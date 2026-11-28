// Training seeds — jobs in each state + the completed job's derived fine-tune
// version. Split from seed.ts (#37).

import type { TrainingJobRow } from '../rows'
import type { SeedCtx } from './ctx'

export function seedTraining(ctx: SeedCtx): void {
  const { db, t, iso } = ctx
  // ── Training jobs ──
  const jobs: TrainingJobRow[] = [
    {
      id: 'job_completed000000000000',
      orgId: '11111111-1111-4111-8111-111111111111',
      baseModelId: 'mdl_llamademo0000000000000',
      baseVersionId: 'ver_llamav100000000000000',
      datasetId: 'ds_sftdemo000000000000000',
      method: 'lora',
      hyperparameters: { epochs: 3, lr: 3e-4, batchSize: 8 },
      gpuType: 'A100-80G',
      gpuCount: 1,
      state: 'completed',
      spec: { framework: 'torchtune', maxSteps: 500 },
      outputVersionId: 'ver_llamav2ft0000000000000',
      resumeCount: 0,
      oom: false,
      progressStep: 500,
      lockedResumePriceCents: 2400,
      stateChangedAt: t - 3 * 864e5,
      createdAt: iso(t - 3 * 864e5 - 600_000),
      updatedAt: iso(t - 3 * 864e5),
    },
    {
      id: 'job_running00000000000000',
      orgId: '11111111-1111-4111-8111-111111111111',
      baseModelId: 'mdl_qwentest000000000000000',
      baseVersionId: 'ver_qwenv10000000000000000',
      datasetId: 'ds_sftdemo000000000000000',
      method: 'sft',
      hyperparameters: { epochs: 2, lr: 1e-4, batchSize: 16 },
      gpuType: 'L20-48G',
      gpuCount: 1,
      state: 'provisioning',
      spec: { framework: 'torchtune', maxSteps: 500 },
      outputVersionId: null,
      resumeCount: 0,
      oom: false,
      progressStep: 0,
      lockedResumePriceCents: 1800,
      stateChangedAt: t - 4_000, // flows queued→…→running shortly after boot; completes in ~1min
      createdAt: iso(t - 60_000),
      updatedAt: iso(t - 4_000),
    },
    {
      id: 'job_failed000000000000000',
      orgId: '11111111-1111-4111-8111-111111111111',
      baseModelId: 'mdl_llamademo0000000000000',
      baseVersionId: 'ver_llamav100000000000000',
      datasetId: 'ds_dpopairs00000000000000',
      method: 'dpo',
      hyperparameters: { epochs: 1, beta: 0.1 },
      gpuType: '4090-24G',
      gpuCount: 1,
      state: 'failed',
      spec: { framework: 'torchtune' },
      outputVersionId: null,
      error: 'torch.cuda.OutOfMemoryError: CUDA out of memory. Tried to allocate 2.00 GiB',
      resumeCount: 0,
      oom: true, // OOM → non-recoverable, resume must 409 (§6.2)
      progressStep: 180,
      lockedResumePriceCents: 1200,
      stateChangedAt: t - 2 * 864e5,
      createdAt: iso(t - 2 * 864e5 - 600_000),
      updatedAt: iso(t - 2 * 864e5),
    },
    {
      // Pre-ADR-0045 history: the form offers lora/qlora only, but past rows may
      // carry out-of-scope methods — the list renders their labels verbatim.
      id: 'job_fullft00000000000000',
      orgId: '11111111-1111-4111-8111-111111111111',
      baseModelId: 'mdl_qwentest000000000000000',
      baseVersionId: 'ver_qwenv10000000000000000',
      datasetId: 'ds_sftdemo000000000000000',
      method: 'full_ft',
      hyperparameters: { epochs: 1, lr: 2e-5, batchSize: 4 },
      gpuType: 'A100-80G',
      gpuCount: 2,
      state: 'completed',
      spec: { framework: 'torchtune', maxSteps: 500 },
      outputVersionId: null,
      resumeCount: 0,
      oom: false,
      progressStep: 500,
      lockedResumePriceCents: 4800,
      stateChangedAt: t - 4 * 864e5,
      createdAt: iso(t - 4 * 864e5 - 600_000),
      updatedAt: iso(t - 4 * 864e5),
    },
  ]
  db.jobs.push(...jobs)

  // Derived fine-tune version produced by the completed job
  db.versions.push({
    id: 'ver_llamav2ft0000000000000',
    orgId: '11111111-1111-4111-8111-111111111111',
    modelId: 'mdl_llamademo0000000000000',
    versionNumber: 2,
    tag: 'lora-ft',
    lifecycleState: 'available',
    visibility: 'private',
    manifestUri: 'models/11111111-1111-4111-8111-111111111111/mdl_llamademo0000000000000/2/manifest.json',
    detectionResult: db.versions[1]!.detectionResult,
    // The derived version inherits the BASE's fact — and the base's fact DATE
    // (never the copy time), exactly like the backend's inheritance rule.
    detectedAt: db.versions[1]!.detectedAt ?? null,
    lineageType: 'fine_tune',
    parentModelId: 'mdl_llamademo0000000000000',
    parentVersionId: 'ver_llamav100000000000000',
    sourceJobId: 'job_completed000000000000',
    createdAt: iso(t - 3 * 864e5),
    updatedAt: iso(t - 3 * 864e5),
  })
}
