
import { fail, ok, type Ctx, type Route } from '../../router'
import { newId, isoNow, PROGRESS_TOTAL } from '../../db'
import type { DatasetRow, Db, ModelVersionRow, TrainingJobRow, TrainingQuoteRow } from '../../rows'
import { setJobState, trainingProgress } from '../../machines'
import { bodyObject, notFoundInOrg, requireActiveProject, requireFields, resolveOrg } from '../util'

const TRAINING_STATES: TrainingJobRow['state'][] = ['queued', 'provisioning', 'initializing', 'running', 'checkpointing', 'finalizing', 'completed', 'failed', 'cancelling', 'cancelled']
const TRAINING_METHODS: TrainingJobRow['method'][] = ['sft', 'dpo', 'lora', 'qlora', 'full_ft', 'ppo']
const ACTIVE_JOB_STATES: readonly TrainingJobRow['state'][] = ['provisioning', 'initializing', 'running', 'checkpointing', 'finalizing']
const ACTIVE_DEPLOYMENT_STATES: readonly Db['deployments'][number]['state'][] = ['creating', 'provisioning', 'loading', 'cold_starting', 'ready', 'idle', 'scaling_down', 'training_hold']
const TRAINING_CONCURRENCY_LIMIT = 5
const MAX_ACTIVE_GPUS_PER_ORG = 10
const QUOTA_RETRY_AFTER_SECONDS = 60

const MAX_AUTO_RESUMES = 3

type TrainingJobWireView = {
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
  quote: TrainingQuoteRow | null
  outputVersionId: string | null
  error: string | null
  projectId: string | null
  createdAt: string
  updatedAt: string
}

function specView(job: TrainingJobRow): Record<string, unknown> {
  const dataset = typeof job.spec?.dataset === 'string' ? job.spec.dataset : undefined
  return {
    baseModelVersion: job.baseVersionId,
    ...(dataset !== undefined ? { dataset } : {}),
    method: job.method,
    hyperparameters: job.hyperparameters ?? {},
  }
}

function trainingQuoteView(
  db: Db,
  version: ModelVersionRow,
  dataset: DatasetRow,
  hyperparameters: Record<string, unknown>,
  gpuType: string,
  gpuCount: number,
): TrainingQuoteRow {
  const priceCents = lockTrainingPriceCents(db, version, dataset, hyperparameters, gpuType, gpuCount)
  const parameterCountB = version.detectionResult?.parameterCount ?? 7
  const rawEpochs = Number(hyperparameters.epochs ?? 3)
  const epochs = Number.isFinite(rawEpochs) && rawEpochs > 0 ? Math.floor(rawEpochs) : 3
  const datasetTokens = Math.round((dataset.rowCount > 0 ? dataset.rowCount : 1000) * 512 * epochs)
  const gpuSeconds = Math.round((6 * parameterCountB * datasetTokens) / 1e6)
  return {
    priceCents,
    chargedOn: 'job_completion',
    paramRange: `${parameterCountB}B`,
    parameterCountB,
    datasetTokens,
    tokensMethod: 'heuristic',
    epochs,
    expectedWallSeconds: Math.max(60, gpuSeconds),
    priceProvenance: 'quote',
    expectedWallProvenance: 'heuristic',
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
      resumedFrom: null,
    },
    quote: job.quote ?? null,
    outputVersionId: job.outputVersionId,
    error: job.error ?? null,
    projectId: job.projectId ?? null,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  }
}

function deriveTrainingMachine(
  ctx: { db: { gpuTypes: { id: string; vramMb: number }[]; versions: ModelVersionRow[] } },
  versionId: string,
  method: TrainingJobRow['method'],
): { gpuType: string; gpuCount: number } {
  const version = ctx.db.versions.find((v) => v.id === versionId)
  const paramB = version?.detectionResult?.parameterCount ?? 0
  const bytesPerParam = method === 'qlora' ? 0.5 : 2
  const requiredMb = Math.ceil((paramB * 1e9 * bytesPerParam) / (1024 * 1024)) + 8192
  const fits = ctx.db.gpuTypes
    .filter((g) => g.vramMb * 0.9 >= requiredMb)
    .sort((a, b) => a.vramMb - b.vramMb)[0]
  return { gpuType: fits?.id ?? ctx.db.gpuTypes[0]!.id, gpuCount: 1 }
}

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
  const now = db.now()
  const balance = db.contractBalances.find((b) => b.orgId === orgId)
  const paidCents =
    balance && balance.state === 'active' && (balance.expiresAt === null || Date.parse(balance.expiresAt) > now)
      ? Math.max(0, balance.balanceCents)
      : 0
  const consumedByGrant = new Map<string, number>()
  for (const entry of db.creditGrantEntries) {
    if (entry.orgId !== orgId) continue
    consumedByGrant.set(entry.grantId, (consumedByGrant.get(entry.grantId) ?? 0) + entry.amountCents)
  }
  const grantCents = db.creditGrants
    .filter(
      (g) =>
        g.orgId === orgId &&
        g.state === 'active' &&
        (g.expiresAt === null || Date.parse(g.expiresAt) > now),
    )
    .reduce((sum, g) => sum + Math.max(0, g.amountCents - (consumedByGrant.get(g.id) ?? 0)), 0)
  return paidCents + grantCents
}

type AdmissionPath = 'training-submit' | 'training-resume'
type AdmissionVerdict = { allowed: true } | { allowed: false; message: string }

function activeGpuCount(ctx: Ctx, orgId: string): number {
  const deploymentGpus = ctx.db.deployments
    .filter((d) => d.orgId === orgId && ACTIVE_DEPLOYMENT_STATES.includes(d.state))
    .reduce((sum, d) => sum + d.gpuCount, 0)
  const trainingGpus = ctx.db.jobs
    .filter((j) => j.orgId === orgId && ACTIVE_JOB_STATES.includes(j.state))
    .reduce((sum, j) => sum + j.gpuCount, 0)
  const evalGpus = ctx.db.evalRuns
    .filter((r) => r.orgId === orgId && r.state === 'running')
    .reduce((sum, r) => sum + (r.candidateSummary?.gpuCount ?? 1), 0)
  return deploymentGpus + trainingGpus + evalGpus
}

function admitOnPath(
  ctx: Ctx,
  path: AdmissionPath,
  req: { orgId: string; priceCents: number; gpuCount: number },
): AdmissionVerdict {
  const availableCents = drawableBalanceCents(ctx.db, req.orgId)
  if (availableCents < req.priceCents) {
    return {
      allowed: false,
      message: 'Prepaid balance cannot cover the projected cost of the next cycle — top up to resume consumption',
    }
  }
  if (path === 'training-resume') {
    const activeGpus = activeGpuCount(ctx, req.orgId)
    if (activeGpus + req.gpuCount > MAX_ACTIVE_GPUS_PER_ORG) {
      return {
        allowed: false,
        message: `Org GPU cap reached (${activeGpus}/${MAX_ACTIVE_GPUS_PER_ORG} GPUs held)`,
      }
    }
  }
  return { allowed: true }
}

export const mlopsTrainingRoutes: Route[] = [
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
      if (method !== 'lora' && method !== 'qlora') {
        fail(ctx, 400, 'training-lifecycle.METHOD_OUT_OF_SCOPE', `method ${method} is outside the ADR-0557 training scope — lora|qlora only`)
        return
      }
      const dataset = ctx.db.datasets.find((d) => d.id === b.datasetId && d.orgId === org.orgId && !d.deletedAt)
      if (!dataset) return void notFoundInOrg(ctx, 'training-lifecycle.DATASET_NOT_FOUND', 'Dataset')
      const version = ctx.db.versions.find((v) => v.id === b.baseVersionId && v.orgId === org.orgId)
      if (!version) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
      const paramB = version.detectionResult?.parameterCount ?? 0
      if (version.detectionResult == null || paramB > 40) {
        fail(ctx, 400, 'training-lifecycle.BASE_MODEL_OUT_OF_SCOPE', 'base model is outside the ADR-0561 scope — ≤40B parameters and a detection result')
        return
      }
      let projectId: string | null = null
      if (b.projectId !== undefined) {
        const project = requireActiveProject(ctx, org.orgId, b.projectId)
        if (!project) return
        projectId = project.id
      }
      const hyperparameters = (b.hyperparameters as Record<string, unknown> | undefined) ?? {}
      const machine = deriveTrainingMachine(ctx, String(b.baseVersionId), method)
      const lockedResumePriceCents = lockTrainingPriceCents(ctx.db, version, dataset, hyperparameters, machine.gpuType, machine.gpuCount)
      const quote = trainingQuoteView(ctx.db, version, dataset, hyperparameters, machine.gpuType, machine.gpuCount)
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
          { retryAfter: QUOTA_RETRY_AFTER_SECONDS },
          { 'Retry-After': String(QUOTA_RETRY_AFTER_SECONDS) },
        )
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
        quote,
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
    method: 'POST',
    pattern: '/training/quote',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['baseModelId', 'baseVersionId', 'datasetId', 'method'])) return
      const method = String(b.method) as TrainingJobRow['method']
      if (method !== 'lora' && method !== 'qlora') {
        fail(ctx, 400, 'training-lifecycle.METHOD_OUT_OF_SCOPE', `method ${method} is outside the ADR-0557 training scope — lora|qlora only`)
        return
      }
      const dataset = ctx.db.datasets.find((d) => d.id === b.datasetId && d.orgId === org.orgId && !d.deletedAt)
      if (!dataset || dataset.rowCount <= 0) {
        fail(ctx, 422, 'training-lifecycle.DATASET_INVALID', 'dataset failed pre-flight validation')
        return
      }
      const version = ctx.db.versions.find((v) => v.id === b.baseVersionId && v.orgId === org.orgId)
      if (!version) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
      const paramB = version.detectionResult?.parameterCount ?? 0
      if (version.detectionResult == null || paramB > 40) {
        fail(ctx, 422, 'training-lifecycle.QUOTE_UNAVAILABLE', 'base model cannot be priced')
        return
      }
      const hyperparameters = (b.hyperparameters as Record<string, unknown> | undefined) ?? {}
      const machine = deriveTrainingMachine(ctx, String(b.baseVersionId), method)
      ok(ctx, 200, { quote: trainingQuoteView(ctx.db, version, dataset, hyperparameters, machine.gpuType, machine.gpuCount) })
    },
  },
  {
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
      if (job) {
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
            { retryAfter: QUOTA_RETRY_AFTER_SECONDS },
            { 'Retry-After': String(QUOTA_RETRY_AFTER_SECONDS) },
          )
          return
        }
      }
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
      if (job.progressStep <= 0) {
        fail(ctx, 404, 'training-lifecycle.CHECKPOINT_NOT_FOUND', 'no checkpoint saved for this job')
        return
      }
      job.resumeCount += 1
      setJobState(ctx.db, job, 'initializing', ctx.db.now())
      ok(ctx, 200, { job: jobView(job) })
    },
  },
]
