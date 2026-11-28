// Training lifecycle — jobs CRUD, limits, cancel/resume. Split (#37).

import { fail, ok, type Ctx, type Route } from '../../router'
import { newId, isoNow, PROGRESS_TOTAL } from '../../db'
import type { DatasetRow, Db, ModelVersionRow, TrainingJobRow } from '../../rows'
import { setJobState, trainingProgress } from '../../machines'
import { bodyObject, notFoundInOrg, requireActiveProject, requireFields, resolveOrg } from '../util'

const TRAINING_STATES: TrainingJobRow['state'][] = ['queued', 'provisioning', 'initializing', 'running', 'checkpointing', 'finalizing', 'completed', 'failed', 'cancelling', 'cancelled']
const TRAINING_METHODS: TrainingJobRow['method'][] = ['sft', 'dpo', 'lora', 'qlora', 'full_ft', 'ppo']
const ACTIVE_JOB_STATES: readonly TrainingJobRow['state'][] = ['provisioning', 'initializing', 'running', 'checkpointing', 'finalizing']
const TRAINING_CONCURRENCY_LIMIT = 5
const QUOTA_RETRY_AFTER_SECONDS = 30

// ADR-0052 §the training face: the tenant declares the JOB, the platform
// declares the MACHINE. The row keeps the card (the mock meters the job against
// it); the wire never names it.
//
// The mirror of the backend's `trainingJobView` — an EXPLICIT ALLOW-LIST, not a
// rest-spread deny-list: the row also carries `oom`, `progressStep`,
// `stateChangedAt`, `lockedResumePriceCents` and `spec.framework`/`spec.maxSteps`,
// and the next internal key added to the row must not ride out by default. The
// resume bookkeeping (`resumeCount`) leaves as the DERIVED `resume` block — the
// same pair the resume route admits against — because the tenant spends that
// budget and the console shows it (frontend-contract: a UI claim needs a wire
// keeper, ADR-0076).
const MAX_AUTO_RESUMES = 3 // mirrors the backend's config.maxAutoResumes (frozen §4.5)

export type TrainingJobWireView = {
  id: string
  orgId: string
  baseModelId: string
  baseVersionId: string
  datasetId: string
  method: TrainingJobRow['method']
  hyperparameters: Record<string, unknown>
  state: TrainingJobRow['state']
  spec: Record<string, unknown>
  resume: { count: number; limit: number; resumedFrom: string | null }
  outputVersionId: string | null
  error: string | null
  projectId: string | null
  createdAt: string
  updatedAt: string
}

/** The tenant's spec — the backend's `trainingSpecView` fields the mock holds a
 *  fact for. The row's `spec.framework`/`spec.maxSteps` are runner bookkeeping
 *  and stay inside the row; `outputTarget` has no mock-side source, so nothing
 *  is invented for it. */
function specView(job: TrainingJobRow): Record<string, unknown> {
  const dataset = typeof job.spec?.dataset === 'string' ? job.spec.dataset : undefined
  return {
    baseModelVersion: job.baseVersionId,
    ...(dataset !== undefined ? { dataset } : {}),
    method: job.method,
    hyperparameters: job.hyperparameters ?? {},
  }
}

function jobView(job: TrainingJobRow): TrainingJobWireView {
  return {
    id: job.id,
    orgId: job.orgId,
    baseModelId: job.baseModelId,
    baseVersionId: job.baseVersionId,
    datasetId: job.datasetId,
    method: job.method,
    hyperparameters: job.hyperparameters ?? {},
    state: job.state,
    spec: specView(job),
    resume: {
      count: job.resumeCount,
      limit: MAX_AUTO_RESUMES,
      // The mock has no eviction-continuation path, so no job here is a
      // continuation; the backend fills this from the stored
      // `spec.resumedFromJobId` (internal) and publishes it as a derived field.
      resumedFrom: null,
    },
    outputVersionId: job.outputVersionId,
    error: job.error ?? null,
    projectId: job.projectId ?? null,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  }
}

/**
 * The machine the platform would pick: the base's own footprint decides the
 * card class, the fewest-card rule decides the count. The mock's arithmetic is
 * its own simplification (the platform's plan is authoritative) — what matters
 * here is that the CONSOLE never sees the answer.
 */
function deriveTrainingMachine(
  ctx: { db: { gpuTypes: { id: string; vramMb: number }[]; versions: ModelVersionRow[] } },
  versionId: string,
  method: TrainingJobRow['method'],
): { gpuType: string; gpuCount: number } {
  const version = ctx.db.versions.find((v) => v.id === versionId)
  const paramB = version?.detectionResult?.parameterCount ?? 0
  // bf16 base = 2 bytes/param (lora), 4-bit base = 0.5 (qlora) + an 8 GB
  // activation allowance — the same shape the platform's model uses.
  const bytesPerParam = method === 'qlora' ? 0.5 : 2
  const requiredMb = Math.ceil((paramB * 1e9 * bytesPerParam) / (1024 * 1024)) + 8192
  const fits = ctx.db.gpuTypes
    .filter((g) => g.vramMb * 0.9 >= requiredMb)
    .sort((a, b) => a.vramMb - b.vramMb)[0]
  return { gpuType: fits?.id ?? ctx.db.gpuTypes[0]!.id, gpuCount: 1 }
}

/** Compute the immutable locked quote (CNY cents, ADR-0049) persisted on the
 *  job row at submit time so resume admission always gates against the locked
 *  price rather than drifting with later catalog updates. */
function lockTrainingPriceCents(
  db: Db,
  version: ModelVersionRow,
  dataset: DatasetRow,
  hyperparameters: Record<string, unknown>,
  gpuType: string,
  gpuCount: number,
): number {
  const modelSizeB = version.detectionResult?.parameterCount ?? 7
  const datasetRows = dataset.rowCount > 0 ? dataset.rowCount : 1000
  const rawEpochs = Number(hyperparameters.epochs ?? 3)
  const epochs = Number.isFinite(rawEpochs) && rawEpochs > 0 ? rawEpochs : 3
  const rate = db.gpuTypes.find((g) => g.id === gpuType)?.pricePerSecondCny ?? 0.0061
  const tokens = datasetRows * 512 * epochs
  const gpuSeconds = Math.round((6 * modelSizeB * tokens) / 1e6)
  const costCny = gpuSeconds * rate * gpuCount
  return Math.max(200, Math.ceil(costCny * 1.6 * 100))
}

function drawableBalanceCents(db: Db, orgId: string): number {
  const balance = db.contractBalances.find((b) => b.orgId === orgId)
  const paidCents = balance && balance.state === 'active' ? Math.max(0, balance.balanceCents) : 0
  const grantCents = db.creditGrants
    .filter((g) => g.orgId === orgId)
    .reduce((sum, g) => sum + Math.max(0, g.amountCents), 0)
  return paidCents + grantCents
}

type AdmissionPath = 'training-submit' | 'training-resume'
type AdmissionVerdict =
  | { allowed: true }
  | { allowed: false; reason: 'insufficient_balance' | 'gpu_capacity_saturated'; retryAfter: number; message: string }

/** Mirrors backend `admitOnPath`:
 *  - `'training-submit'`: balance leg only (over-cap jobs stay `queued`).
 *  - `'training-resume'`: locked-quote balance leg + GPU capacity leg. */
function admitOnPath(
  ctx: Ctx,
  path: AdmissionPath,
  req: { orgId: string; priceCents: number; gpuCount: number },
): AdmissionVerdict {
  const availableCents = drawableBalanceCents(ctx.db, req.orgId)
  if (availableCents < req.priceCents) {
    return {
      allowed: false,
      reason: 'insufficient_balance',
      retryAfter: QUOTA_RETRY_AFTER_SECONDS,
      message: `Insufficient balance (${availableCents}c available, ${req.priceCents}c required for ${path})`,
    }
  }
  if (path === 'training-resume') {
    const activeJobs = ctx.db.jobs.filter((j) => j.orgId === req.orgId && ACTIVE_JOB_STATES.includes(j.state))
    const activeGpus = activeJobs.reduce((sum, j) => sum + j.gpuCount, 0)
    if (activeJobs.length >= TRAINING_CONCURRENCY_LIMIT || activeGpus + req.gpuCount > TRAINING_CONCURRENCY_LIMIT) {
      return {
        allowed: false,
        reason: 'gpu_capacity_saturated',
        retryAfter: QUOTA_RETRY_AFTER_SECONDS,
        message: 'GPU capacity is saturated for this organization — retry after active training jobs finish',
      }
    }
  }
  return { allowed: true }
}

export const mlopsTrainingRoutes: Route[] = [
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
      const rows = ctx.db.jobs
        .filter((j) => j.orgId === org.orgId && (!stateFilter || j.state === stateFilter))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      // total counts the same filtered set, independent of limit.
      const jobs = rows.slice(0, limit).map((j) => ({ ...jobView(j), progress: trainingProgress(j) }))
      ok(ctx, 200, { jobs, total: rows.length })
    },
  },
  {
    method: 'POST',
    pattern: '/training/jobs',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['baseModelId', 'baseVersionId', 'datasetId', 'method'])) return
      const method = String(b.method) as TrainingJobRow['method']
      if (!TRAINING_METHODS.includes(method)) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `method must be one of ${TRAINING_METHODS.join('|')}`)
        return
      }
      // ADR-0045 scope: the server accepts lora|qlora only — the other enum
      // values are a refusal, not a job.
      if (method !== 'lora' && method !== 'qlora') {
        fail(ctx, 400, 'training-lifecycle.METHOD_OUT_OF_SCOPE', `method ${method} is outside the ADR-0045 training scope — lora|qlora only`)
        return
      }
      const dataset = ctx.db.datasets.find((d) => d.id === b.datasetId && d.orgId === org.orgId && !d.deletedAt)
      if (!dataset) return void notFoundInOrg(ctx, 'training-lifecycle.DATASET_NOT_FOUND', 'Dataset')
      const version = ctx.db.versions.find((v) => v.id === b.baseVersionId && v.orgId === org.orgId)
      if (!version) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
      // ADR-0071 scope: the base is ≤16e9 parameters AND carries a detection
      // result (the platform sizes from it). `parameterCount` is in BILLIONS
      // here, like the platform's own row.
      const paramB = version.detectionResult?.parameterCount ?? 0
      if (version.detectionResult == null || paramB > 16) {
        fail(ctx, 400, 'training-lifecycle.BASE_MODEL_OUT_OF_SCOPE', 'base model is outside the ADR-0071 scope — ≤16B parameters and a detection result')
        return
      }
      // gh #199 — optional client-project attribution (404 foreign / 409 archived).
      let projectId: string | null = null
      if (b.projectId !== undefined) {
        const project = requireActiveProject(ctx, org.orgId, b.projectId)
        if (!project) return
        projectId = project.id
      }
      const hyperparameters = (b.hyperparameters as Record<string, unknown> | undefined) ?? {}
      // The machine is the platform's — a card in the body is ignored.
      const machine = deriveTrainingMachine(ctx, String(b.baseVersionId), method)
      const lockedResumePriceCents = lockTrainingPriceCents(ctx.db, version, dataset, hyperparameters, machine.gpuType, machine.gpuCount)
      // Submit runs balance-only admission; over-cap jobs still queue.
      const admission = admitOnPath(ctx, 'training-submit', {
        orgId: org.orgId,
        priceCents: lockedResumePriceCents,
        gpuCount: machine.gpuCount,
      })
      if (!admission.allowed) {
        fail(
          ctx,
          429,
          'training-lifecycle.QUOTA_EXCEEDED',
          admission.message,
          { retryAfter: admission.retryAfter, reason: admission.reason },
          { 'Retry-After': String(admission.retryAfter) },
        )
        return
      }
      // gh #198: an unstaged hub base trains directly (the node pulls the
      // weights from the live upstream at launch), so there is no pin-to-storage
      // precondition here — only a genuinely dead upstream link is refused, and
      // that lives on the real backend (`training-lifecycle.UPSTREAM_MODEL_UNREACHABLE`).
      const now = isoNow(ctx.db.now)
      const job: TrainingJobRow = {
        id: newId('job'),
        orgId: org.orgId,
        baseModelId: String(b.baseModelId),
        baseVersionId: String(b.baseVersionId),
        datasetId: String(b.datasetId),
        method,
        hyperparameters,
        ...machine,
        state: 'queued',
        projectId,
        spec: { framework: 'llama_factory', maxSteps: PROGRESS_TOTAL, dataset: dataset.name },
        outputVersionId: null,
        error: null,
        resumeCount: 0,
        oom: false,
        progressStep: 0,
        lockedResumePriceCents,
        stateChangedAt: ctx.db.now(),
        createdAt: now,
        updatedAt: now,
      }
      Object.defineProperty(job, 'lockedResumePriceCents', {
        value: lockedResumePriceCents,
        writable: false,
        enumerable: true,
        configurable: false,
      })
      ctx.db.jobs.push(job)
      ok(ctx, 200, { job: jobView(job) })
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
      const running = ctx.db.jobs.filter((j) => j.orgId === org.orgId && ACTIVE_JOB_STATES.includes(j.state)).length
      ok(ctx, 200, {
        limits: {
          concurrency: { limit: TRAINING_CONCURRENCY_LIMIT, running },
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
      // The live route answers `{ job }` and nothing else — the progress face is
      // GET /observability/training/:jobId. `progress`/`status` here are
      // mock-side surplus for the console's raw JSON viewer (src/lib/resources/
      // training.ts documents why no rendered field may read them); `jobView`
      // stays the exact allow-list projection, so nothing internal rides in
      // through this spread.
      ok(ctx, 200, {
        job: { ...jobView(job), progress, progressPercent: progress.percent },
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
      ok(ctx, 200, { job: jobView(job) })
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
      if (job.resumeCount >= MAX_AUTO_RESUMES) {
        fail(ctx, 409, 'training-lifecycle.RESUME_LIMIT_EXCEEDED', `maxAutoResumes (${MAX_AUTO_RESUMES}) reached`)
        return
      }
      // The resume comes back to a SAVED checkpoint; a job that failed before
      // its first save has nothing to come back to (404, not a retryable fault).
      if (job.progressStep <= 0) {
        fail(ctx, 404, 'training-lifecycle.CHECKPOINT_NOT_FOUND', 'no checkpoint saved for this job')
        return
      }
      // Re-admit spend against the job's immutable locked quote and verify GPU
      // capacity before mutating state or resumeCount (ADR-0049 / #93).
      const admission = admitOnPath(ctx, 'training-resume', {
        orgId: org.orgId,
        priceCents: job.lockedResumePriceCents,
        gpuCount: job.gpuCount,
      })
      if (!admission.allowed) {
        fail(
          ctx,
          429,
          'training-lifecycle.QUOTA_EXCEEDED',
          admission.message,
          { retryAfter: admission.retryAfter, reason: admission.reason },
          { 'Retry-After': String(admission.retryAfter) },
        )
        return
      }
      job.resumeCount += 1
      setJobState(ctx.db, job, 'initializing', ctx.db.now())
      ok(ctx, 200, { job: jobView(job) })
    },
  },
]
