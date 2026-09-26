// Datasets, training lifecycle, eval runs, billing, observability.
// Billing/observability usage endpoints return the backend's aggregate objects
// ({usage: MeteredUsage} / {usage: {inference,training,storage}, advancedAccess}).

import { fail, ok, type Ctx, type Route } from '../router'
import { newId, isoNow, PROGRESS_TOTAL, type DatasetRow, type TrainingJobRow, type EvalRunRow, type EvalScorerRow, type InvoiceRow, type ContractOrderRow, type ContractPaymentRow, type ContractBalanceRow } from '../db'
import { setJobState, trainingProgress, setEvalRunState } from '../machines'
import { bodyObject, notFoundInOrg, requireFields, resolveOrg } from './util'

const TRAINING_STATES: TrainingJobRow['state'][] = ['queued', 'provisioning', 'initializing', 'running', 'checkpointing', 'finalizing', 'completed', 'failed', 'cancelling', 'cancelled']
const TRAINING_METHODS: TrainingJobRow['method'][] = ['sft', 'dpo', 'lora', 'qlora', 'full_ft', 'ppo']

// Eval cap — backend eval.maxExamples default (frontend-contract.md §7.6)
const EVAL_MAX_EXAMPLES = 200

// Mirrors the backend planMap (composition.ts, ADR-0028): checkout resolves the
// provider first (billing.INVALID_PROVIDER), then priceId (billing.INVALID_PRICE).
const CHECKOUT_PRICE_IDS: Record<string, string[]> = {
  alipay: ['price_payg_monthly', 'price_committed_monthly'],
  wechat_pay: ['price_payg_monthly', 'price_committed_monthly'],
  mock: ['price_mock', 'price_mock_committed'],
}

// Wire shape mirrors src/modules/eval/service.ts EvalRun (report lives on the
// GET response, not the run row — the real backend stores it behind reportUri).
function evalRunToWire(r: EvalRunRow): Omit<EvalRunRow, 'report' | 'stateChangedAt'> {
  const { report: _report, stateChangedAt: _stateChangedAt, ...wire } = r
  void _report
  void _stateChangedAt
  return wire
}

// 'invalid' = a registered type with bad fields (backend: Zod → INVALID_ARGUMENT);
// null = unregistered type (backend: UNSUPPORTED_SCORER).
function parseScorer(b: Record<string, unknown>): EvalScorerRow | 'invalid' | null {
  const raw = (b.scorer ?? {}) as Record<string, unknown>
  const type = String(raw.type ?? 'exact_match')
  if (type === 'judge') {
    const judgeVersionId = String(raw.judgeVersionId ?? '')
    const rubric = String(raw.rubric ?? '')
    if (!judgeVersionId || !rubric.trim()) return 'invalid'
    return {
      type,
      caseSensitive: raw.caseSensitive === true,
      trimWhitespace: raw.trimWhitespace !== false,
      judgeVersionId,
      rubric,
    }
  }
  if (type !== 'exact_match' && type !== 'contains') return null
  return {
    type,
    caseSensitive: raw.caseSensitive === true,
    trimWhitespace: raw.trimWhitespace !== false,
  }
}

function windowFrom(ctx: Ctx): { start: Date; end: Date } {
  const q = ctx.query
  const startRaw = q.get('startDate') ?? q.get('from')
  const endRaw = q.get('endDate') ?? q.get('to')
  const end = endRaw ? new Date(endRaw) : new Date(ctx.db.now())
  const start = startRaw ? new Date(startRaw) : new Date(end.getTime() - 7 * 864e5)
  return { start, end }
}

function usageRecords(db: Ctx['db'], start: Date, end: Date): { periodStart: string; periodEnd: string; qty: number; costCny: number }[] {
  return db.usage.filter((r) => {
    const t = new Date(r.periodStart).getTime()
    return t >= start.getTime() && t <= end.getTime()
  })
}

// Real wire shape (metering.queryUsage): {usage: {value, periodStart, periodEnd,
// aggregation, source, rollupLag}} — one aggregate object, no record list. value is
// GPU-seconds for the inference/training meters and the CNY charge for storage.
function meteredUsage(value: number, start: Date, end: Date, unit?: string) {
  return {
    value: Number(value.toFixed(4)),
    ...(unit !== undefined ? { unit } : {}),
    periodStart: start.toISOString(),
    periodEnd: end.toISOString(),
    aggregation: 'sum',
    source: 'rollup' as const,
    rollupLag: null,
  }
}

// Inference GPU-seconds for the window — the billed lines carry real gpu-second
// quantities (request forward-pass + occupancy cold/idle), same meter the real
// backend rolls up.
function inferenceGpuSeconds(ctx: Ctx, orgId: string, start: Date, end: Date): number {
  return ctx.db.billingLines
    .filter((l) => l.orgId === orgId)
    .filter((l) => {
      const t = new Date(l.billedAt).getTime()
      return t >= start.getTime() && t <= end.getTime()
    })
    .reduce((s, l) => s + l.billedGpuSeconds, 0)
}

// Training GPU-seconds for the window — elapsed job time × gpuCount per job.
function trainingGpuSeconds(ctx: Ctx, orgId: string, start: Date, end: Date): number {
  return ctx.db.jobs
    .filter((j) => j.orgId === orgId)
    .map((j) => {
      const startT = Math.max(new Date(j.createdAt).getTime(), start.getTime())
      const endT = Math.min(ctx.db.now(), end.getTime())
      return Math.max(0, Math.round((endT - startT) / 1000)) * j.gpuCount
    })
    .reduce((s, q) => s + q, 0)
}

// Storage charge (CNY) for the window — ~10% of the seeded inference cost basis.
function storageCostCny(ctx: Ctx, start: Date, end: Date): number {
  return usageRecords(ctx.db, start, end).reduce((s, r) => s + r.costCny * 0.1, 0)
}

// ── Contract-settlement wire helpers ──
// `overdue` is a computed read-surface flag (never stored): a confirmed TERMS
// order past its settlement interval. The real service keys it off the
// settlement ledger; the mock approximates from createdAt + periodDays.
function isOrderOverdue(ctx: Ctx, o: ContractOrderRow): boolean {
  return (
    o.state === 'confirmed' &&
    o.settlementPeriodDays !== null &&
    ctx.db.now() > new Date(o.createdAt).getTime() + o.settlementPeriodDays * 864e5
  )
}

function wireOrder(ctx: Ctx, o: ContractOrderRow): ContractOrderRow & { overdue: boolean } {
  return { ...o, overdue: isOrderOverdue(ctx, o) }
}

/** Balance `overdue` mirrors isOrgTermsOverdue — any confirmed terms order past interval. */
function wireBalance(ctx: Ctx, b: ContractBalanceRow): ContractBalanceRow & { overdue: boolean } {
  const overdue = ctx.db.contractOrders.some((o) => o.orgId === b.orgId && isOrderOverdue(ctx, o))
  return { ...b, overdue }
}

/**
 * Receipt → payment row + pooled-balance credit + ledger entry, keyed
 * `order-payment:<orderId>:<reference>` (the backend's single-driver
 * invariant: payments are the ONLY credit path).
 */
function creditFromReceipt(
  ctx: Ctx,
  order: ContractOrderRow,
  amountCents: number,
  reference: string,
  receivedAt?: string,
): ContractPaymentRow {
  const now = isoNow(ctx.db.now)
  const payment: ContractPaymentRow = {
    id: newId('pay'),
    orgId: order.orgId,
    orderId: order.id,
    amountCents,
    reference,
    receivedAt: receivedAt ?? now,
    createdAt: now,
  }
  ctx.db.contractPayments.push(payment)
  let balance = ctx.db.contractBalances.find((b) => b.orgId === order.orgId)
  if (!balance) {
    balance = {
      id: newId('bal'),
      orgId: order.orgId,
      balanceCents: 0,
      remainderMillicents: 0,
      expiresAt: null,
      state: 'active',
      createdAt: now,
      updatedAt: now,
    }
    ctx.db.contractBalances.push(balance)
  }
  balance.balanceCents += amountCents
  balance.updatedAt = now
  ctx.db.contractBalanceEntries.push({
    id: newId('ent'),
    orgId: order.orgId,
    balanceId: balance.id,
    direction: 'credit',
    amountCents,
    meterKey: null,
    idempotencyKey: `order-payment:${order.id}:${reference}`,
    createdAt: now,
  })
  return payment
}

export const mlopsRoutes: Route[] = [
  // ── Datasets ──
  {
    method: 'GET',
    pattern: '/datasets',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const limit = Math.min(100, Number(ctx.query.get('limit') ?? 20) || 20)
      const datasets = ctx.db.datasets.filter((d) => d.orgId === org.orgId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit)
      ok(ctx, 200, { datasets })
    },
  },
  {
    method: 'POST',
    pattern: '/datasets',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['name', 'format', 'manifestUri'])) return
      const format = String(b.format)
      if (!['jsonl', 'csv', 'parquet', 'hf_dataset'].includes(format)) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `format must be jsonl|csv|parquet|hf_dataset (got ${format})`)
        return
      }
      const now = isoNow(ctx.db.now)
      const dataset: DatasetRow = {
        id: newId('ds'),
        orgId: org.orgId,
        name: String(b.name),
        format: format as DatasetRow['format'],
        schema: (b.schema as DatasetRow['schema'] | undefined) ?? { fields: {} },
        rowCount: Number(b.rowCount ?? 0) || 0,
        manifestUri: String(b.manifestUri),
        createdAt: now,
        updatedAt: now,
      }
      ctx.db.datasets.push(dataset)
      ok(ctx, 200, { dataset })
    },
  },

  // ── Training ──
  {
    method: 'GET',
    pattern: '/training/jobs',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const stateFilter = ctx.query.get('state')
      if (stateFilter && !TRAINING_STATES.includes(stateFilter as TrainingJobRow['state'])) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `Unknown state filter ${stateFilter}`)
        return
      }
      const limit = Math.min(100, Number(ctx.query.get('limit') ?? 20) || 20)
      const jobs = ctx.db.jobs
        .filter((j) => j.orgId === org.orgId && (!stateFilter || j.state === stateFilter))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit)
        .map((j) => ({ ...j, progress: trainingProgress(j) }))
      ok(ctx, 200, { jobs })
    },
  },
  {
    method: 'POST',
    pattern: '/training/jobs',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['baseModelId', 'baseVersionId', 'datasetId', 'method', 'gpuType'])) return
      const method = String(b.method) as TrainingJobRow['method']
      if (!TRAINING_METHODS.includes(method)) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `method must be one of ${TRAINING_METHODS.join('|')}`)
        return
      }
      const dataset = ctx.db.datasets.find((d) => d.id === b.datasetId && d.orgId === org.orgId)
      if (!dataset) return void notFoundInOrg(ctx, 'training-lifecycle.DATASET_NOT_FOUND', 'Dataset')
      const version = ctx.db.versions.find((v) => v.id === b.baseVersionId && v.orgId === org.orgId)
      if (!version) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
      if (version.source === 'hub' && !version.stagedAt) {
        fail(ctx, 409, 'training-lifecycle.BASE_VERSION_NOT_STAGED', 'Base version weights are still on the hub — pin to storage first (POST /hub-import/versions/:versionId/pin)')
        return
      }
      const now = isoNow(ctx.db.now)
      const job: TrainingJobRow = {
        id: newId('job'),
        orgId: org.orgId,
        baseModelId: String(b.baseModelId),
        baseVersionId: String(b.baseVersionId),
        datasetId: String(b.datasetId),
        method,
        hyperparameters: (b.hyperparameters as Record<string, unknown> | undefined) ?? {},
        gpuType: String(b.gpuType),
        gpuCount: Math.max(1, Number(b.gpuCount ?? 1) || 1),
        state: 'queued',
        spec: { framework: 'llama_factory', maxSteps: PROGRESS_TOTAL, dataset: dataset.name },
        outputVersionId: null,
        error: null,
        resumeCount: 0,
        oom: false,
        progressStep: 0,
        stateChangedAt: ctx.db.now(),
        createdAt: now,
        updatedAt: now,
      }
      ctx.db.jobs.push(job)
      ok(ctx, 200, { job })
    },
  },
  {
    // GET /training/limits — mirrors backend: the single platform concurrency
    // ceiling (TRAINING_CONCURRENCY_LIMIT), running = active-state jobs (same
    // set as mappers.ts ACTIVE_JOB_STATES). The per-plan tier map and the
    // entitlement flags this used to carry are retired (ADR-0036).
    method: 'GET',
    pattern: '/training/limits',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const ACTIVE = ['provisioning', 'initializing', 'running', 'checkpointing', 'finalizing']
      const running = ctx.db.jobs.filter((j) => j.orgId === org.orgId && ACTIVE.includes(j.state)).length
      ok(ctx, 200, {
        limits: {
          concurrency: { limit: 5, running },
        },
      })
    },
  },
  {
    method: 'GET',
    pattern: '/training/jobs/:jobId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const job = ctx.db.jobs.find((j) => j.id === ctx.params.jobId && j.orgId === org.orgId)
      if (!job) return void notFoundInOrg(ctx, 'training-lifecycle.JOB_NOT_FOUND', 'Job')
      const progress = trainingProgress(job)
      ok(ctx, 200, {
        job: { ...job, progress, progressPercent: progress.percent },
        progress,
        status: { state: job.state, elapsedSeconds: Math.round((ctx.db.now() - job.stateChangedAt) / 1000) },
      })
    },
  },
  {
    method: 'POST',
    pattern: '/training/jobs/:jobId/cancel',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const job = ctx.db.jobs.find((j) => j.id === ctx.params.jobId && j.orgId === org.orgId)
      if (!job) return void notFoundInOrg(ctx, 'training-lifecycle.JOB_NOT_FOUND', 'Job')
      const cancellable: TrainingJobRow['state'][] = ['queued', 'provisioning', 'initializing', 'running', 'checkpointing']
      if (!cancellable.includes(job.state)) {
        fail(ctx, 409, 'training-lifecycle.INVALID_STATE_TRANSITION', `cancel not allowed from ${job.state}`)
        return
      }
      if (job.state === 'queued') setJobState(ctx.db, job, 'cancelled', ctx.db.now())
      else setJobState(ctx.db, job, 'cancelling', ctx.db.now())
      ok(ctx, 200, { job })
    },
  },
  {
    method: 'POST',
    pattern: '/training/jobs/:jobId/resume',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const job = ctx.db.jobs.find((j) => j.id === ctx.params.jobId && j.orgId === org.orgId)
      if (!job) return void notFoundInOrg(ctx, 'training-lifecycle.JOB_NOT_FOUND', 'Job')
      if (job.state !== 'failed') {
        fail(ctx, 409, 'training-lifecycle.INVALID_STATE_TRANSITION', `resume requires failed (current: ${job.state})`)
        return
      }
      if (job.oom) {
        fail(ctx, 409, 'training-lifecycle.NON_RECOVERABLE_FAILURE', 'OOM failure is non-recoverable — reduce batch size and resubmit')
        return
      }
      if (job.resumeCount >= 3) {
        fail(ctx, 409, 'training-lifecycle.RESUME_LIMIT_EXCEEDED', 'maxAutoResumes (3) reached')
        return
      }
      job.resumeCount += 1
      setJobState(ctx.db, job, 'initializing', ctx.db.now())
      ok(ctx, 200, { job })
    },
  },

  // ── Eval (§6.3/§7.6 — candidate vs base over the same capped example set) ──
  {
    method: 'POST',
    pattern: '/eval/runs',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['candidateVersionId', 'baseVersionId', 'datasetId'])) return
      if (b.candidateVersionId === b.baseVersionId) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'candidateVersionId and baseVersionId must differ')
        return
      }
      const candidate = ctx.db.versions.find((v) => v.id === b.candidateVersionId && v.orgId === org.orgId)
      if (!candidate) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
      const base = ctx.db.versions.find((v) => v.id === b.baseVersionId && v.orgId === org.orgId)
      if (!base) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
      const dataset = ctx.db.datasets.find((d) => d.id === b.datasetId && d.orgId === org.orgId)
      if (!dataset) return void notFoundInOrg(ctx, 'training-lifecycle.DATASET_NOT_FOUND', 'Dataset')
      if (dataset.format !== 'jsonl') {
        fail(ctx, 400, 'eval.UNSUPPORTED_DATASET_FORMAT', `eval datasets must be jsonl (got ${dataset.format})`)
        return
      }
      if (dataset.rowCount <= 0) {
        fail(ctx, 400, 'eval.EMPTY_DATASET', 'dataset has 0 rows')
        return
      }
      const scorer = parseScorer(b)
      if (scorer === null) {
        fail(ctx, 400, 'eval.UNSUPPORTED_SCORER', 'scorer.type must be exact_match|contains|judge')
        return
      }
      if (scorer === 'invalid') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'judge scorer requires judgeVersionId + rubric')
        return
      }
      if (scorer.type === 'judge') {
        const judge = ctx.db.versions.find((v) => v.id === scorer.judgeVersionId && v.orgId === org.orgId)
        if (!judge) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
      }
      const limit = Number(b.limit)
      const capped = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : EVAL_MAX_EXAMPLES
      const now = isoNow(ctx.db.now)
      const run: EvalRunRow = {
        id: newId('evr'),
        orgId: org.orgId,
        candidateVersionId: String(b.candidateVersionId),
        baseVersionId: String(b.baseVersionId),
        datasetId: String(b.datasetId),
        state: 'queued',
        scorer,
        gpuType: 'A100-80G',
        examplesCount: Math.min(dataset.rowCount, capped),
        candidateSummary: null,
        baseSummary: null,
        reportUri: null,
        report: null,
        error: null,
        stateChangedAt: ctx.db.now(),
        createdAt: now,
        updatedAt: now,
      }
      ctx.db.evalRuns.push(run)
      ok(ctx, 200, { run: evalRunToWire(run) })
    },
  },
  {
    method: 'GET',
    pattern: '/eval/runs',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const limit = Math.min(100, Number(ctx.query.get('limit') ?? 20) || 20)
      const runs = ctx.db.evalRuns
        .filter((r) => r.orgId === org.orgId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit)
        .map(evalRunToWire)
      ok(ctx, 200, { runs })
    },
  },
  {
    method: 'GET',
    pattern: '/eval/runs/:runId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const run = ctx.db.evalRuns.find((r) => r.id === ctx.params.runId && r.orgId === org.orgId)
      if (!run) return void notFoundInOrg(ctx, 'eval.EVAL_RUN_NOT_FOUND', 'Eval run')
      ok(ctx, 200, { run: evalRunToWire(run), report: run.report })
    },
  },
  {
    // GET /eval/runs/:runId/export → text/markdown attachment (issue 14 item 4).
    // Refuses non-completed runs with 409 like the real backend.
    method: 'GET',
    pattern: '/eval/runs/:runId/export',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const run = ctx.db.evalRuns.find((r) => r.id === ctx.params.runId && r.orgId === org.orgId)
      if (!run) return void notFoundInOrg(ctx, 'eval.EVAL_RUN_NOT_FOUND', 'Eval run')
      if (run.state !== 'completed') {
        fail(ctx, 409, 'eval.EVAL_RUN_NOT_COMPLETED', `Eval run is ${run.state} - only completed runs export`)
        return
      }
      const report = run.report as { comparison?: { winner?: string; delta?: number } } | null
      const md = [
        `# Eval run ${run.id}`,
        ``,
        `- Candidate: ${run.candidateVersionId}`,
        `- Base: ${run.baseVersionId}`,
        `- Dataset: ${run.datasetId}`,
        `- Scorer: ${JSON.stringify(run.scorer)}`,
        `- Examples: ${run.examplesCount}`,
        `- Result: ${report?.comparison?.winner ?? '—'} (delta ${report?.comparison?.delta ?? '—'})`,
        ``,
        `_Exported ${isoNow(ctx.db.now)}_`,
      ].join('\n')
      ctx.res.statusCode = 200
      ctx.res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
      ctx.res.setHeader('Content-Disposition', `attachment; filename="eval-run-${run.id}.md"`)
      ctx.res.end(md)
    },
  },

  // ── Billing ──
  {
    method: 'GET',
    pattern: '/billing/inference/usage',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const { start, end } = windowFrom(ctx)
      ok(ctx, 200, { usage: meteredUsage(inferenceGpuSeconds(ctx, org.orgId, start, end), start, end) })
    },
  },
  {
    // GET /billing/inference/lines — per-billed-unit detail (issue 11 item 2).
    // Keyset by line id (ULID mint order); ?snapshotTime= bounds the walk's
    // billed_at upper edge so a mid-walk commit can't hide below the cursor.
    // linesAvailableFrom = the table's deploy marker — a window starting before
    // it is PARTIAL (no lines existed yet, the sum understates usage).
    method: 'GET',
    pattern: '/billing/inference/lines',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const q = ctx.query
      const kind = q.get('kind') ?? undefined
      if (kind !== undefined && kind !== 'request' && kind !== 'occupancy_cycle') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `Unknown kind ${kind}`, { param: 'kind' })
        return
      }
      const deploymentId = q.get('deploymentId') ?? undefined
      const limit = Math.min(500, Math.max(1, Number(q.get('limit') ?? '100') || 100))
      const cursor = q.get('cursor') ?? undefined
      const { start, end } = windowFrom(ctx)
      const snapshotRaw = q.get('snapshotTime')
      const snapshotMs = snapshotRaw ? new Date(snapshotRaw).getTime() : ctx.db.now()
      const snapshotTime = new Date(snapshotMs).toISOString()

      const rows = ctx.db.billingLines
        .filter((l) => l.orgId === org.orgId)
        .filter((l) => (deploymentId ? l.deploymentId === deploymentId : true))
        .filter((l) => (kind ? l.kind === kind : true))
        .filter((l) => {
          const t = new Date(l.billedAt).getTime()
          return t >= start.getTime() && t <= end.getTime() && t <= snapshotMs
        })
        .filter((l) => (cursor ? l.id > cursor : true))
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

      const page = rows.slice(0, limit)
      const nextCursor = rows.length > limit ? page[page.length - 1]!.id : null
      // orgId is row-internal — the tenant line shape never carries it.
      const lines = page.map(({ orgId: _orgId, ...line }) => line)
      ok(ctx, 200, {
        lines,
        nextCursor,
        linesAvailableFrom: '2026-09-15T00:00:00.000Z',
        snapshotTime,
      })
    },
  },
  {
    method: 'GET',
    pattern: '/billing/training/usage',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const { start, end } = windowFrom(ctx)
      ok(ctx, 200, { usage: meteredUsage(trainingGpuSeconds(ctx, org.orgId, start, end), start, end) })
    },
  },
  {
    method: 'GET',
    pattern: '/billing/storage/usage',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const { start, end } = windowFrom(ctx)
      ok(ctx, 200, { usage: meteredUsage(storageCostCny(ctx, start, end), start, end) })
    },
  },
  {
    // GET /billing/eval/charges — one priced line item per settled run
    // (backlog 14-S3). Derived from the completed runs' leg summaries: the
    // charge IS both legs' billed total (totals only — no rate/source cost).
    method: 'GET',
    pattern: '/billing/eval/charges',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const limit = Math.min(100, Math.max(1, Number(ctx.query.get('limit') ?? '20') || 20))
      const charges = ctx.db.evalRuns
        .flatMap((r) => {
          if (r.orgId !== org.orgId || r.state !== 'completed' || !r.candidateSummary || !r.baseSummary) return []
          return [
            {
              id: `chg_${r.id.slice(4)}`,
              orgId: r.orgId,
              runId: r.id,
              gpuType: r.gpuType,
              gpuSeconds: Number((r.candidateSummary.gpuSeconds + r.baseSummary.gpuSeconds).toFixed(6)),
              costCny: Number((r.candidateSummary.costCny + r.baseSummary.costCny).toFixed(6)),
              createdAt: r.updatedAt,
            },
          ]
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit)
      ok(ctx, 200, { charges })
    },
  },
  {
    method: 'POST',
    pattern: '/billing/training/estimate',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      const modelSizeB = Number(b.modelSizeB ?? 7) || 7
      const datasetRows = Number(b.datasetRows ?? 1000) || 1000
      const epochs = Number(b.epochs ?? 3) || 3
      const gpuCount = Math.max(1, Number(b.gpuCount ?? 1) || 1)
      const gpu = ctx.db.gpuTypes.find((g) => g.id === b.gpuType) ?? ctx.db.gpuTypes[0]!
      // Heuristic: 6 × params × tokens seconds on the offered GPU, ~512 tokens/row/epoch.
      // Real wire shape: {estimate: {estimatedCostCny, estimatedGpuSeconds,
      // confidence, marginPercent}} — resources/sizing digs the 'estimate' key.
      const tokens = datasetRows * 512 * epochs
      const gpuSeconds = Math.round((6 * modelSizeB * tokens) / 1e6 / gpuCount)
      const estimatedCostCny = Number((gpuSeconds * gpu.pricePerSecondCny * gpuCount).toFixed(2))
      ok(ctx, 200, {
        estimate: {
          estimatedCostCny,
          estimatedGpuSeconds: gpuSeconds,
          confidence: 'heuristic',
          marginPercent: 15,
        },
      })
    },
  },

  // ── Billing subscription (Alipay checkout) ──
  // Demo seed has NO subscription: GET always answers { subscription: null } so the
  // console exercises the upgrade path. checkout loops back in-page via a relative url.
  {
    method: 'GET',
    pattern: '/billing/subscription',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      ok(ctx, 200, { subscription: null })
    },
  },
  {
    method: 'POST',
    pattern: '/billing/checkout',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['priceId', 'provider', 'successUrl', 'cancelUrl'])) return
      const ids = CHECKOUT_PRICE_IDS[String(b.provider)]
      if (!ids) return void fail(ctx, 400, 'billing.INVALID_PROVIDER', `Unknown provider ${String(b.provider)}`)
      if (!ids.includes(String(b.priceId))) {
        return void fail(ctx, 400, 'billing.INVALID_PRICE', `Price ID ${String(b.priceId)} not found for provider ${String(b.provider)}`)
      }
      ok(ctx, 201, { sessionId: 'mock_cs_1', url: '/billing?checkout=success', customerId: 'mock_cus_1' })
    },
  },
  {
    method: 'POST',
    pattern: '/billing/cancel',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      // Backend resolves the subscription from session+org — no body.
      ok(ctx, 200, { canceled: true })
    },
  },

  // ── Billing invoice requests (product invoicing module) ──
  // Mirrors src/modules/invoicing: orgId via ?orgId= (resolveOrg query wins, body
  // accepted); trade lookup by globally-unique out_trade_no where a foreign-org
  // trade is the SAME 404 as a missing one (no existence leak); only 'confirmed'
  // trades are invoicable; a repeat request hits the UNIQUE (out_trade_no) backstop
  // → 409. amountCents/invoiceNumber stay null until the (human) back office issues.
  {
    method: 'GET',
    pattern: '/billing/invoice-requests',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const invoices = ctx.db.invoices
        .filter((i) => i.orgId === org.orgId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      ok(ctx, 200, { invoices })
    },
  },
  {
    method: 'POST',
    pattern: '/billing/invoice-requests',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      // Zod-first parity (requestInvoiceSchema): missing fields → 400 INVALID_ARGUMENT
      if (!requireFields(ctx, b, ['outTradeNo', 'titleType', 'title'])) return
      const outTradeNo = String(b.outTradeNo).trim()
      const titleType = String(b.titleType)
      const title = String(b.title).trim()
      const taxId = typeof b.taxId === 'string' && b.taxId.trim() ? b.taxId.trim() : undefined
      if (titleType !== 'personal' && titleType !== 'company') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `titleType must be personal|company, got ${titleType}`)
        return
      }
      if (titleType === 'company' && !taxId) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'taxId is required when titleType is company')
        return
      }
      const trade = ctx.db.trades.find((x) => x.outTradeNo === outTradeNo)
      if (!trade || trade.orgId !== org.orgId) {
        fail(ctx, 404, 'invoicing.TRADE_NOT_FOUND', `No confirmed trade '${outTradeNo}' in this org`)
        return
      }
      if (trade.status !== 'confirmed') {
        fail(ctx, 400, 'invoicing.TRADE_NOT_CONFIRMED', `Trade '${outTradeNo}' is not settled yet (status=${trade.status})`)
        return
      }
      if (ctx.db.invoices.some((x) => x.outTradeNo === outTradeNo)) {
        fail(ctx, 409, 'invoicing.INVOICE_ALREADY_REQUESTED', `Trade '${outTradeNo}' already has an invoice request`)
        return
      }
      const now = isoNow(ctx.db.now)
      const invoice: InvoiceRow = {
        id: newId('inv'),
        orgId: org.orgId,
        userId: trade.userId,
        outTradeNo,
        titleType,
        title,
        taxId: taxId ?? null,
        amountCents: null,
        invoiceNumber: null,
        status: 'requested',
        createdAt: now,
        updatedAt: now,
        issuedAt: null,
      }
      ctx.db.invoices.push(invoice)
      ok(ctx, 200, { invoice })
    },
  },

  // ── Contract settlement (ADR-0030) ──
  // Wire parity with src/modules/contract-settlement: orders draft→confirmed→
  // settled/cancelled; payments (POST /orders/:id/payments) are the ONLY credit
  // driver of the pooled balance; `overdue` is computed, never stored.
  {
    method: 'POST',
    pattern: '/orders',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['amountCents', 'plan', 'titleType', 'title'])) return
      const amountCents = Number(b.amountCents)
      if (!Number.isInteger(amountCents) || amountCents < 1) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'amountCents must be a positive integer')
        return
      }
      const titleType = String(b.titleType)
      if (titleType !== 'personal' && titleType !== 'company') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `titleType must be personal|company, got ${titleType}`)
        return
      }
      if (titleType === 'company' && !String(b.taxId ?? '').trim()) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'taxId is required when titleType is company')
        return
      }
      const now = isoNow(ctx.db.now)
      const order: ContractOrderRow = {
        id: newId('ord'),
        orgId: org.orgId,
        amountCents,
        plan: String(b.plan),
        reservationId: typeof b.reservationId === 'string' && b.reservationId.trim() ? b.reservationId : null,
        settlementPeriodDays: b.settlementPeriodDays != null ? Math.max(1, Math.floor(Number(b.settlementPeriodDays))) : null,
        titleType,
        title: String(b.title).trim(),
        taxId: typeof b.taxId === 'string' && b.taxId.trim() ? b.taxId.trim() : null,
        state: 'draft',
        createdAt: now,
        updatedAt: now,
      }
      ctx.db.contractOrders.push(order)
      ok(ctx, 201, { order: wireOrder(ctx, order) })
    },
  },
  {
    method: 'GET',
    pattern: '/orders',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const orders = ctx.db.contractOrders
        .filter((o) => o.orgId === org.orgId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((o) => wireOrder(ctx, o))
      ok(ctx, 200, { orders })
    },
  },
  {
    method: 'GET',
    pattern: '/orders/:orderId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const order = ctx.db.contractOrders.find((o) => o.id === ctx.params.orderId && o.orgId === org.orgId)
      if (!order) return void notFoundInOrg(ctx, 'contractSettlement.ORDER_NOT_FOUND', 'Order')
      ok(ctx, 200, { order: wireOrder(ctx, order) })
    },
  },
  {
    method: 'POST',
    pattern: '/orders/:orderId/confirm',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const order = ctx.db.contractOrders.find((o) => o.id === ctx.params.orderId && o.orgId === org.orgId)
      if (!order) return void notFoundInOrg(ctx, 'contractSettlement.ORDER_NOT_FOUND', 'Order')
      if (order.state !== 'draft') {
        fail(ctx, 409, 'contractSettlement.ORDER_INVALID_STATE', `Order is ${order.state}, only a draft confirms`)
        return
      }
      const prepay = order.settlementPeriodDays === null
      order.state = prepay ? 'settled' : 'confirmed'
      order.updatedAt = isoNow(ctx.db.now)
      if (prepay) {
        // Synthetic full-amount receipt under 'prepay-confirm' — the same
        // receipt→credit path as a real payment (single-driver invariant).
        creditFromReceipt(ctx, order, order.amountCents, 'prepay-confirm')
      }
      ok(ctx, 200, { order: wireOrder(ctx, order) })
    },
  },
  {
    method: 'POST',
    pattern: '/orders/:orderId/payments',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const order = ctx.db.contractOrders.find((o) => o.id === ctx.params.orderId && o.orgId === org.orgId)
      if (!order) return void notFoundInOrg(ctx, 'contractSettlement.ORDER_NOT_FOUND', 'Order')
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['amountCents', 'reference'])) return
      const amountCents = Number(b.amountCents)
      if (!Number.isInteger(amountCents) || amountCents < 1) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'amountCents must be a positive integer')
        return
      }
      const reference = String(b.reference).trim()
      // Idempotent per (order, reference): a re-POSTed receipt replays the row.
      const existing = ctx.db.contractPayments.find((p) => p.orgId === org.orgId && p.orderId === order.id && p.reference === reference)
      if (existing) {
        ok(ctx, 201, { payment: existing })
        return
      }
      if (order.state !== 'confirmed') {
        fail(ctx, 409, 'contractSettlement.ORDER_INVALID_STATE', `Order is ${order.state}, only confirmed orders take receipts`)
        return
      }
      const received = ctx.db.contractPayments
        .filter((p) => p.orderId === order.id)
        .reduce((s, p) => s + p.amountCents, 0)
      if (received + amountCents > order.amountCents) {
        fail(ctx, 409, 'contractSettlement.PAYMENT_OVERPAYS_ORDER', `Receipts may not exceed the contracted amount (${order.amountCents})`)
        return
      }
      const payment = creditFromReceipt(ctx, order, amountCents, reference, typeof b.receivedAt === 'string' ? b.receivedAt : undefined)
      ok(ctx, 201, { payment })
    },
  },
  {
    method: 'POST',
    pattern: '/orders/:orderId/cancel',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const order = ctx.db.contractOrders.find((o) => o.id === ctx.params.orderId && o.orgId === org.orgId)
      if (!order) return void notFoundInOrg(ctx, 'contractSettlement.ORDER_NOT_FOUND', 'Order')
      if (order.state !== 'draft' && order.state !== 'confirmed') {
        fail(ctx, 409, 'contractSettlement.ORDER_INVALID_STATE', `Order is ${order.state}, settled/cancelled are terminal`)
        return
      }
      order.state = 'cancelled'
      order.updatedAt = isoNow(ctx.db.now)
      ok(ctx, 200, { order: wireOrder(ctx, order) })
    },
  },
  {
    method: 'GET',
    pattern: '/balances',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const balance = ctx.db.contractBalances.find((b) => b.orgId === org.orgId) ?? null
      // grantCents rides beside the paid balance as its OWN figure (ADR-0037
      // decision 6) — the console never blends the two, and the wire carries no
      // grant expiry date.
      const grantCents = ctx.db.launchGrants
        .filter((g) => g.orgId === org.orgId)
        .reduce((sum, g) => sum + g.amountCents, 0)
      ok(ctx, 200, { balance: balance ? wireBalance(ctx, balance) : null, grantCents, receivableCents: 0 })
    },
  },
  {
    method: 'GET',
    pattern: '/balances/:balanceId/entries',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const balance = ctx.db.contractBalances.find((b) => b.id === ctx.params.balanceId && b.orgId === org.orgId)
      if (!balance) return void notFoundInOrg(ctx, 'contractSettlement.BALANCE_NOT_FOUND', 'Balance')
      const entries = ctx.db.contractBalanceEntries
        .filter((e) => e.balanceId === balance.id && e.orgId === org.orgId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      ok(ctx, 200, { entries })
    },
  },

  // ── Observability ──
  {
    // Real wire shape: {usage: {inference, training, storage: UsageBreakdown},
    // advancedAccess: {granted}} — per-domain aggregate + feature gate, no record
    // list. The envelope peel keeps both keys; observability reads them verbatim.
    method: 'GET',
    pattern: '/observability/usage',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const { start, end } = windowFrom(ctx)
      ok(ctx, 200, {
        usage: {
          inference: meteredUsage(inferenceGpuSeconds(ctx, org.orgId, start, end), start, end, 'gpu-second'),
          training: meteredUsage(trainingGpuSeconds(ctx, org.orgId, start, end), start, end, 'gpu-second'),
          storage: meteredUsage(storageCostCny(ctx, start, end), start, end, 'cny'),
        },
        advancedAccess: { granted: true },
      })
    },
  },
  {
    method: 'GET',
    pattern: '/observability/deployments/:deploymentId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const d = ctx.db.deployments.find((x) => x.id === ctx.params.deploymentId && x.orgId === org.orgId)
      if (!d) return void notFoundInOrg(ctx, 'observability.DEPLOYMENT_NOT_FOUND', 'Deployment')
      const health = d.state === 'ready' ? 'healthy' : d.state === 'idle' ? 'idle' : d.state === 'scaled_to_zero' ? 'stopped' : d.state === 'failed' ? 'unhealthy' : 'starting'
      ok(ctx, 200, {
        deployment: {
          deploymentId: d.id,
          orgId: d.orgId,
          modelId: d.modelId,
          versionId: d.versionId,
          name: d.name,
          state: d.state,
          health,
          gpuType: d.gpuType,
          gpuCount: d.gpuCount,
          tensorParallelSize: d.tensorParallelSize ?? 1,
          pipelineParallelSize: d.pipelineParallelSize ?? 1,
          idleTimeoutSeconds: d.idleTimeoutSeconds,
          endpointUrl: d.endpointUrl,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        },
      })
    },
  },
  {
    method: 'GET',
    pattern: '/observability/training/:jobId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const job = ctx.db.jobs.find((j) => j.id === ctx.params.jobId && j.orgId === org.orgId)
      if (!job) return void notFoundInOrg(ctx, 'observability.JOB_NOT_FOUND', 'Job')
      ok(ctx, 200, {
        job: {
          jobId: job.id,
          orgId: job.orgId,
          baseModelId: job.baseModelId,
          baseVersionId: job.baseVersionId,
          datasetId: job.datasetId,
          method: job.method,
          gpuType: job.gpuType,
          gpuCount: job.gpuCount,
          state: job.state,
          outputVersionId: job.outputVersionId,
          error: job.error ?? null,
          createdAt: job.createdAt,
          updatedAt: job.updatedAt,
          progress: { state: job.state, elapsedSeconds: Math.round((ctx.db.now() - job.stateChangedAt) / 1000) },
        },
      })
    },
  },
  {
    method: 'GET',
    pattern: '/observability/capabilities',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      // The in-process mock presents a fully-configured backend (B-01 would
      // report mock:true only when a real provider slot fell back). Mirrors
      // the backend's resolved per-slot provider truth.
      ok(ctx, 200, {
        capabilities: {
          storage: { providers: ['s3'], mock: false },
          gpu: { providerCount: 2, mock: false },
          serving: { providers: ['vllm'], mock: false },
          training: { providers: ['llama_factory'], mock: false },
          payment: { providers: ['alipay'], mock: false },
        },
      })
    },
  },
]
