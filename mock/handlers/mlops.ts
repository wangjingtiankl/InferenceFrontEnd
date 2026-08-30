// Datasets, training lifecycle, billing, observability.
// Billing returns the backend's flat rollup object; observability/usage returns an
// hourly records array (the console's buildDailySeries charts it).

import { fail, ok, type Ctx, type Route } from '../router'
import { newId, isoNow, PROGRESS_TOTAL, type DatasetRow, type TrainingJobRow } from '../db'
import { setJobState, trainingProgress } from '../machines'
import { bodyObject, hashInt, notFoundInOrg, requireFields, resolveOrg } from './util'

const TRAINING_STATES: TrainingJobRow['state'][] = ['queued', 'provisioning', 'initializing', 'running', 'checkpointing', 'finalizing', 'completed', 'failed', 'cancelling', 'cancelled']
const TRAINING_METHODS: TrainingJobRow['method'][] = ['sft', 'dpo', 'lora', 'qlora', 'full_ft', 'ppo']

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

function flatTotals(records: { periodStart: string; periodEnd: string; qty: number; costCny: number }[], tokenProxy: boolean) {
  const totalTokens = records.reduce((s, r) => s + r.qty, 0)
  const totalCostCny = Number(records.reduce((s, r) => s + r.costCny, 0).toFixed(4))
  const periodStart = records[0]?.periodStart ?? new Date(0).toISOString()
  const periodEnd = records[records.length - 1]?.periodEnd ?? new Date(0).toISOString()
  return {
    // Backend shape: usage = single flat totals object (metering.queryUsage rollup).
    usage: { value: totalCostCny, periodStart, periodEnd, aggregation: 'hourly', source: 'rollup' as const, rollupLag: null },
    // Frontend rollup fields (getBillingRollup reads count/totalTokens/totalCostCny).
    // Deliberately no `records`/`items`/`data` array here: peelToCanonical would strip
    // the object to the bare array and the totals would be lost.
    count: records.length,
    totalTokens: tokenProxy ? totalTokens : undefined,
    totalCostCny,
    totalCost: totalCostCny,
    periodStart,
    periodEnd,
  }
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

  // ── Billing ──
  {
    method: 'GET',
    pattern: '/billing/inference/usage',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const { start, end } = windowFrom(ctx)
      ok(ctx, 200, flatTotals(usageRecords(ctx.db, start, end), true))
    },
  },
  {
    method: 'GET',
    pattern: '/billing/training/usage',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const { start, end } = windowFrom(ctx)
      // GPU-seconds rollup from training jobs in the window.
      const records = ctx.db.jobs
        .filter((j) => j.orgId === org.orgId)
        .map((j) => {
          const startT = Math.max(new Date(j.createdAt).getTime(), start.getTime())
          const endT = Math.min(ctx.db.now(), end.getTime())
          const seconds = Math.max(0, Math.round((endT - startT) / 1000))
          const gpu = ctx.db.gpuTypes.find((g) => g.id === j.gpuType)
          const rate = gpu?.pricePerSecondCny ?? 0.0061
          return {
            periodStart: new Date(startT).toISOString(),
            periodEnd: new Date(endT).toISOString(),
            qty: seconds * j.gpuCount,
            costCny: Number((seconds * j.gpuCount * rate).toFixed(4)),
          }
        })
        .filter((r) => r.qty > 0)
      ok(ctx, 200, flatTotals(records, false))
    },
  },
  {
    method: 'GET',
    pattern: '/billing/storage/usage',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const { start, end } = windowFrom(ctx)
      const records = usageRecords(ctx.db, start, end).map((r) => ({
        periodStart: r.periodStart,
        periodEnd: r.periodEnd,
        qty: 12_800_000_000, // ~12.8GB mocked snapshots
        costCny: Number((r.costCny * 0.1).toFixed(4)),
      }))
      ok(ctx, 200, flatTotals(records, false))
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
      const tokens = datasetRows * 512 * epochs
      const gpuSeconds = Math.round((6 * modelSizeB * tokens) / 1e6 / gpuCount)
      const estimatedCostCny = Number((gpuSeconds * gpu.pricePerSecondCny * gpuCount).toFixed(2))
      ok(ctx, 200, {
        estimatedCostCny,
        cost: estimatedCostCny, // getBillingRollup(result)?.cost on Billing.tsx
        totalCostCny: estimatedCostCny,
        estimatedGpuSeconds: gpuSeconds,
        gpuHours: Number((gpuSeconds / 3600).toFixed(2)),
        confidence: 'heuristic',
        marginPercent: 15,
        gpuType: gpu.id,
        gpuCount,
        tokens,
      })
    },
  },

  // ── Observability ──
  {
    // Hourly records array — the console peels `records` and charts it via
    // buildDailySeries (periodStart + costCny + qty per record).
    method: 'GET',
    pattern: '/observability/usage',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const { start, end } = windowFrom(ctx)
      ok(ctx, 200, { records: usageRecords(ctx.db, start, end) })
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
      const h = hashInt(d.id + new Date().toISOString().slice(0, 13))
      const metrics = {
        requests: 120 + (h % 400),
        tokensIn: 48_000 + (h % 90_000),
        tokensOut: 31_000 + (h % 70_000),
        gpuSeconds: Math.round((ctx.db.now() - d.stateChangedAt) / 1000) * d.gpuCount,
        costCny: Number((((h % 900) + 100) / 100).toFixed(2)),
        latency: { p50Ms: 180 + (h % 120), p95Ms: 420 + (h % 300) },
        throughput: { tokensPerSecond: 900 + (h % 600), gpuUtilizationPct: 55 + (h % 35) },
        vram: { usedMb: 14_000 + (h % 8_000), totalMb: 81_920 },
      }
      const series = Array.from({ length: 24 }, (_, i) => ({
        t: new Date(ctx.db.now() - (23 - i) * 3600_000).toISOString(),
        requests: 40 + ((h + i * 37) % 220),
        tokens: 4_000 + ((h + i * 91) % 18_000),
      }))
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
          metrics,
          series,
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
      const progress = trainingProgress(job)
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
          progressPercent: progress.percent,
          metrics: progress.metrics,
          steps: { currentStep: progress.currentStep, totalSteps: progress.totalSteps },
        },
      })
    },
  },
]
