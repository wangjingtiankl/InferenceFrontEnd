// Training lifecycle — jobs CRUD, limits, cancel/resume. Split (#37).

import { fail, ok, type Route } from '../../router'
import { newId, isoNow, PROGRESS_TOTAL } from '../../db'
import type { ModelVersionRow, TrainingJobRow } from '../../rows'
import { setJobState, trainingProgress } from '../../machines'
import { bodyObject, notFoundInOrg, requireActiveProject, requireFields, resolveOrg } from '../util'

const TRAINING_STATES: TrainingJobRow['state'][] = ['queued', 'provisioning', 'initializing', 'running', 'checkpointing', 'finalizing', 'completed', 'failed', 'cancelling', 'cancelled']
const TRAINING_METHODS: TrainingJobRow['method'][] = ['sft', 'dpo', 'lora', 'qlora', 'full_ft', 'ppo']

// ADR-0052 §the training face: the tenant declares the JOB, the platform
// declares the MACHINE. The row keeps the card (the mock meters the job
// against it); the wire never names it.
function jobView(job: TrainingJobRow): Omit<TrainingJobRow, 'gpuType' | 'gpuCount'> {
  const { gpuType: _gpuType, gpuCount: _gpuCount, ...rest } = job
  return rest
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
      const dataset = ctx.db.datasets.find((d) => d.id === b.datasetId && d.orgId === org.orgId)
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
        hyperparameters: (b.hyperparameters as Record<string, unknown> | undefined) ?? {},
        // The machine is the platform's — a card in the body is ignored.
        ...deriveTrainingMachine(ctx, String(b.baseVersionId), method),
        state: 'queued',
        projectId,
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
      if (job.resumeCount >= 3) {
        fail(ctx, 409, 'training-lifecycle.RESUME_LIMIT_EXCEEDED', 'maxAutoResumes (3) reached')
        return
      }
      job.resumeCount += 1
      setJobState(ctx.db, job, 'initializing', ctx.db.now())
      ok(ctx, 200, { job: jobView(job) })
    },
  },
]
