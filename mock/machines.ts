// Deployment (§6.1) and training (§6.2) state machines as pure tick functions.
// tick(db, now) advances every entity whose dwell time elapsed; called on a 1s
// interval by the middleware and directly by tests with a synthetic clock.

import { TIMINGS, PROGRESS_TOTAL, type Db, type DeploymentRow, type TrainingJobRow } from './db'
import { detectFromName } from './handlers/util'

function advanceDeployment(db: Db, d: DeploymentRow, now: number): void {
  const held = now - d.stateChangedAt
  switch (d.state) {
    case 'creating':
      if (held >= TIMINGS.deployment.creating) setDeploymentState(db, d, 'provisioning', now)
      break
    case 'provisioning':
      if (held >= TIMINGS.deployment.provisioning) setDeploymentState(db, d, 'loading', now)
      break
    case 'loading':
      if (held >= TIMINGS.deployment.loading) {
        setDeploymentState(db, d, 'ready', now)
        d.endpointUrl = `https://mock-gateway.local/deployments/${d.id}`
      }
      break
    case 'cold_starting':
      if (held >= TIMINGS.coldStartMs) {
        // Warm-pool fast path: reattach + load completes within the Retry-After
        // window so the Playground's single automatic retry succeeds.
        setDeploymentState(db, d, 'ready', now)
        d.endpointUrl = `https://mock-gateway.local/deployments/${d.id}`
      }
      break
    case 'ready':
      if (held >= TIMINGS.idleAfterMs) setDeploymentState(db, d, 'idle', now)
      break
    case 'idle':
      // prod: 30s drain after idleTimeout; compressed so the cold-start demo
      // repeats (~2min after going idle, a warm deployment scales back to zero).
      if (held >= 30_000) setDeploymentState(db, d, 'scaling_down', now)
      break
    case 'scaling_down':
      if (held >= 3000) setDeploymentState(db, d, 'scaled_to_zero', now)
      break
    default:
      break
  }
}

export function setDeploymentState(db: Db, d: DeploymentRow, state: DeploymentRow['state'], now: number): void {
  d.state = state
  d.stateChangedAt = now
  d.updatedAt = new Date(now).toISOString()
  void db
}

const TRAINING_FLOW: TrainingJobRow['state'][] = ['queued', 'provisioning', 'initializing', 'running']

function advanceJob(db: Db, j: TrainingJobRow, now: number): void {
  const held = now - j.stateChangedAt
  const idx = TRAINING_FLOW.indexOf(j.state)
  if (idx >= 0 && idx < TRAINING_FLOW.length - 1) {
    const gate = j.state === 'queued' ? TIMINGS.training.queued : j.state === 'provisioning' ? TIMINGS.training.provisioning : TIMINGS.training.initializing
    if (held >= gate) setJobState(db, j, TRAINING_FLOW[idx + 1]!, now)
    return
  }
  switch (j.state) {
    case 'running': {
      const pct = Math.min(1, held / TIMINGS.trainingRunMs)
      j.progressStep = Math.round(pct * PROGRESS_TOTAL)
      j.updatedAt = new Date(now).toISOString()
      if (pct >= 1) setJobState(db, j, 'checkpointing', now)
      break
    }
    case 'checkpointing':
      if (held >= TIMINGS.training.checkpointing) setJobState(db, j, 'finalizing', now)
      break
    case 'finalizing': {
      if (held < TIMINGS.training.finalizing) break
      const derived = registerDerivedVersion(db, j, now)
      j.outputVersionId = derived.id
      setJobState(db, j, 'completed', now)
      break
    }
    case 'cancelling':
      if (held >= TIMINGS.training.cancelling) setJobState(db, j, 'cancelled', now)
      break
    default:
      break
  }
}

function registerDerivedVersion(db: Db, j: TrainingJobRow, now: number): ModelVersionRowLike {
  const base = db.versions.find((v) => v.id === j.baseVersionId)
  const model = db.models.find((m) => m.id === j.baseModelId)
  const siblings = db.versions.filter((v) => v.modelId === j.baseModelId)
  const nextNumber = siblings.reduce((max, v) => Math.max(max, v.versionNumber), 0) + 1
  const version = {
    id: `ver-${j.id.replace(/^job-/, '')}-ft`,
    orgId: j.orgId,
    modelId: j.baseModelId,
    versionNumber: nextNumber,
    tag: `${j.method}-ft`,
    lifecycleState: 'available' as const,
    visibility: 'private' as const,
    manifestUri: `models/${j.orgId}/${j.baseModelId}/${nextNumber}/manifest.json`,
    detectionResult: base?.detectionResult ?? null,
    lineageType: 'fine_tune' as const,
    parentModelId: j.baseModelId,
    parentVersionId: j.baseVersionId,
    sourceJobId: j.id,
    createdAt: new Date(now).toISOString(),
    updatedAt: new Date(now).toISOString(),
  }
  db.versions.push(version)
  if (model && !model.defaultVersionId) model.defaultVersionId = version.id
  return version
}

type ModelVersionRowLike = Db['versions'][number]

export function setJobState(db: Db, j: TrainingJobRow, state: TrainingJobRow['state'], now: number): void {
  j.state = state
  j.stateChangedAt = now
  j.updatedAt = new Date(now).toISOString()
  if (state === 'initializing') j.progressStep = 0
  void db
}

export function tick(db: Db, now: number): void {
  for (const d of db.deployments) advanceDeployment(db, d, now)
  for (const j of db.jobs) advanceJob(db, j, now)
  // model-detection completes during validation: fill detectionResult if the
  // version reaches `available` without one (model-detection 5-level fallback).
  for (const v of db.versions) {
    if (v.lifecycleState === 'validating' && now - new Date(v.createdAt).getTime() >= TIMINGS.versionValidationMs) {
      v.lifecycleState = 'available'
      v.updatedAt = new Date(now).toISOString()
      const model = db.models.find((m) => m.id === v.modelId)
      if (!v.detectionResult) v.detectionResult = detectFromName(model?.name ?? 'unknown-model')
      if (model && !model.defaultVersionId) model.defaultVersionId = v.id
    }
  }
  // expire sessions lazily
  for (const [token, s] of db.sessions) {
    if (s.expiresAt <= now) db.sessions.delete(token)
  }
}

export function startTicker(db: Db, intervalMs = 1000): () => void {
  const timer = setInterval(() => tick(db, Date.now()), intervalMs)
  if (typeof timer === 'object' && timer !== null && 'unref' in timer) timer.unref()
  return () => clearInterval(timer)
}

export function trainingProgress(j: TrainingJobRow): { currentStep: number; totalSteps: number; percent: number; metrics: Record<string, number> } {
  const percent = Math.round((j.progressStep / PROGRESS_TOTAL) * 100)
  const loss = Number((2.4 * Math.exp(-4 * (j.progressStep / PROGRESS_TOTAL)) + 0.35).toFixed(4))
  return {
    currentStep: j.progressStep,
    totalSteps: PROGRESS_TOTAL,
    percent,
    metrics: { loss, lr: 3e-4, tokensPerSecond: Math.round(1400 + 120 * Math.sin(j.progressStep / 50)) },
  }
}
