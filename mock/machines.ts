// Deployment (§6.1), training (§6.2) and eval (§6.3) state machines as pure tick
// functions. tick(db, now) advances every entity whose dwell time elapsed; called
// on a 1s interval by the middleware and directly by tests with a synthetic clock.

import { TIMINGS, PROGRESS_TOTAL, GPU_CATALOG } from './db'
import type { Db, DeploymentRow, TrainingJobRow, EvalRunRow, EvalExampleScoreRow, EvalLegSummaryRow, EvalReportRow } from './rows'
import { detectFromName, hashInt } from './handlers/util'

function advanceDeployment(db: Db, d: DeploymentRow, now: number): void {
  if (d.pinState) return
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
        // endpointUrl set before the transition so the `.ready` timeline event
        // carries it as cause (mirror of the real event payload's `endpoint`).
        d.endpointUrl = `https://mock-gateway.local/deployments/${d.id}`
        setDeploymentState(db, d, 'ready', now)
      }
      break
    case 'cold_starting':
      if (held >= TIMINGS.coldStartMs) {
        // Warm-pool fast path: reattach + load completes within the Retry-After
        // window so the Playground's single automatic retry succeeds.
        d.endpointUrl = `https://mock-gateway.local/deployments/${d.id}`
        setDeploymentState(db, d, 'ready', now)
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

// States whose transition emits a `deployments.deployment.*` outbox event in
// the real backend (module layer). Transient states (provisioning/loading/
// cold_starting/scaling_down) never produce rows — the timeline reads only
// what the outbox persisted.
const DEPLOYMENT_EVENT_KINDS: Partial<Record<DeploymentRow['state'], string>> = {
  ready: 'deployments.deployment.ready',
  idle: 'deployments.deployment.idle',
  scaled_to_zero: 'deployments.deployment.scaled_to_zero',
  failed: 'deployments.deployment.failed',
}

export function setDeploymentState(db: Db, d: DeploymentRow, state: DeploymentRow['state'], now: number): void {
  d.state = state
  d.stateChangedAt = now
  d.updatedAt = new Date(now).toISOString()
  const kind = DEPLOYMENT_EVENT_KINDS[state]
  if (kind) {
    // Cause mirror: ready → endpoint payload, failed → error text (the real
    // route derives these in timelineEventCause).
    const cause = state === 'ready' ? d.endpointUrl ?? undefined : state === 'failed' ? d.failure?.cause : undefined
    d.events.push(cause !== undefined ? { kind, cause, at: d.updatedAt } : { kind, at: d.updatedAt })
  }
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
    // The derived version inherits the base's fact — and its DATE (a copy never
    // stamps the copy time).
    detectedAt: base?.detectedAt ?? null,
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

// ── Eval run (§6.3) ──
// Both legs run over the SAME capped example set so the summaries are directly
// comparable (mirror of src/modules/eval/service.ts semantics, deterministic).

const EVAL_QA_POOL: Array<{ input: string; expected: string }> = [
  { input: 'What is the capital of France?', expected: 'Paris' },
  { input: 'Name the largest planet in the solar system.', expected: 'Jupiter' },
  { input: 'Who wrote the novel "Pride and Prejudice"?', expected: 'Jane Austen' },
  { input: 'What is 17 multiplied by 24?', expected: '408' },
  { input: 'Which element has the chemical symbol Fe?', expected: 'Iron' },
  { input: 'What language is primarily spoken in Brazil?', expected: 'Portuguese' },
  { input: 'How many continents are there on Earth?', expected: 'Seven' },
  { input: 'What year did the Apollo 11 mission land on the Moon?', expected: '1969' },
]

const EVAL_DISTRACTOR: Record<string, string> = {
  Paris: 'Lyon',
  Jupiter: 'Saturn',
  'Jane Austen': 'Charlotte Brontë',
  '408': '416',
  Iron: 'Copper',
  Portuguese: 'Spanish',
  Seven: 'Five',
  '1969': '1972',
}

// Same normalization/score rule as the backend scorer so the report's
// actual/expected/score triple stays self-consistent (contract §7.6).
function normalizeScorerText(text: string, scorer: EvalRunRow['scorer']): string {
  let out = text
  if (scorer.trimWhitespace) out = out.trim()
  if (!scorer.caseSensitive) out = out.toLowerCase()
  return out
}

function scoreEvalExample(expected: string, actual: string, scorer: EvalRunRow['scorer']): { score: 0 | 1; detail: string } {
  const exp = normalizeScorerText(expected, scorer)
  const act = normalizeScorerText(actual, scorer)
  if (scorer.type === 'exact_match') {
    return act === exp
      ? { score: 1, detail: 'exact match' }
      : { score: 0, detail: 'output does not equal the expected answer' }
  }
  if (scorer.type === 'judge') {
    // Mock grader: PASS when the output carries the expected answer —
    // detail mirrors the real judge's `judge verdict: PASS|FAIL` contract.
    const pass = exp.length > 0 && act.includes(exp)
    return { score: pass ? 1 : 0, detail: `judge verdict: ${pass ? 'PASS' : 'FAIL'}` }
  }
  return exp.length > 0 && act.includes(exp)
    ? { score: 1, detail: 'expected answer found in output' }
    : { score: 0, detail: 'expected answer not found in output' }
}

function legActual(expected: string, pass: boolean, scorer: EvalRunRow['scorer']): string {
  if (!pass) return EVAL_DISTRACTOR[expected] ?? 'I do not know.'
  if (scorer.type === 'exact_match') return expected
  return `The answer is ${expected}, based on the passage.`
}

function buildLegSummary(leg: 'candidate' | 'base', versionId: string, run: EvalRunRow, examples: EvalExampleScoreRow[], gpuPricePerSecondCny: number): EvalLegSummaryRow {
  const passedCount = examples.reduce((s, e) => s + e.score, 0)
  const totalCount = examples.length
  const avgScore = totalCount > 0 ? Number((passedCount / totalCount).toFixed(4)) : 0
  const gpuSeconds = Math.max(1, Math.round(TIMINGS.eval.running / 2 / 1000))
  const costCny = Number((gpuSeconds * gpuPricePerSecondCny).toFixed(4))
  return {
    leg,
    versionId,
    gpuType: run.gpuType,
    gpuSeconds,
    gpuCount: 1,
    costCny,
    // The mock has no tiered runs, so a leg's charge IS its measured cost —
    // one number, frozen when the leg drew (#61).
    chargedCny: costCny,
    avgScore,
    passRate: avgScore,
    passedCount,
    totalCount,
  }
}

/** Wilson score interval (z=1.96) — the same estimator the backend's
 *  eval/service/statistics applies to a single-version pass rate. */
function wilsonInterval(passed: number, n: number): [number, number] {
  if (n <= 0) return [0, 0]
  const z = 1.96
  const p = passed / n
  const denom = 1 + (z * z) / n
  const centre = (p + (z * z) / (2 * n)) / denom
  const half = ((z / denom) * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n)))
  return [Number((centre - half).toFixed(4)), Number((centre + half).toFixed(4))]
}

/** Deterministic report for a completed run — 'paired' scores both legs and
 *  states a winner; 'single' scores one leg and states a rate with its spread
 *  (ADR-0050 decision 1). */
export function buildEvalReport(run: EvalRunRow): EvalReportRow {
  const gpu = GPU_CATALOG.find((g) => g.id === run.gpuType) ?? GPU_CATALOG[0]!
  const count = Math.max(1, run.examplesCount)
  const candidateExamples: EvalExampleScoreRow[] = []
  const baseExamples: EvalExampleScoreRow[] = []
  for (let i = 0; i < count; i++) {
    const qa = EVAL_QA_POOL[i % EVAL_QA_POOL.length]!
    const h = hashInt(`${run.id}:${i}`)
    const candidatePass = h % 100 < 85 // ~0.85 pass rate
    const scorer = run.scorer
    const cActual = legActual(qa.expected, candidatePass, scorer)
    const cScore = scoreEvalExample(qa.expected, cActual, scorer)
    candidateExamples.push({ index: i, input: qa.input, expected: qa.expected, actual: cActual, score: cScore.score, detail: cScore.detail })
    if (run.mode === 'paired') {
      const basePass = h % 100 < 65 // ~0.65 — candidate improves over base
      const bActual = legActual(qa.expected, basePass, scorer)
      const bScore = scoreEvalExample(qa.expected, bActual, scorer)
      baseExamples.push({ index: i, input: qa.input, expected: qa.expected, actual: bActual, score: bScore.score, detail: bScore.detail })
    }
  }
  const candidateSummary = buildLegSummary('candidate', run.candidateVersionId, run, candidateExamples, gpu.pricePerSecondCny)
  if (run.mode === 'single') {
    const interval = wilsonInterval(candidateSummary.passedCount, candidateSummary.totalCount)
    return {
      runId: run.id,
      datasetId: run.datasetId,
      scorer: run.scorer,
      gpuType: run.gpuType,
      mode: 'single',
      candidate: { versionId: run.candidateVersionId, summary: candidateSummary, examples: candidateExamples },
      passRateStats: {
        n: candidateSummary.totalCount,
        requestedExamples: run.examplesCount,
        passedCount: candidateSummary.passedCount,
        interval,
        measurement: `${(candidateSummary.passRate * 100).toFixed(1)}% pass rate over ${candidateSummary.totalCount} scored examples (95% CI ${(interval[0] * 100).toFixed(1)}–${(interval[1] * 100).toFixed(1)}%).`,
      },
    }
  }
  // Paired runs carry a baseVersionId by construction — the POST handler enforces
  // the same equivalence the backend's column CHECK does.
  const baseVersionId = run.baseVersionId as string
  const baseSummary = buildLegSummary('base', baseVersionId, run, baseExamples, gpu.pricePerSecondCny)
  const delta = Number((candidateSummary.avgScore - baseSummary.avgScore).toFixed(4))
  return {
    runId: run.id,
    datasetId: run.datasetId,
    scorer: run.scorer,
    gpuType: run.gpuType,
    mode: 'paired',
    candidate: { versionId: run.candidateVersionId, summary: candidateSummary, examples: candidateExamples },
    base: { versionId: baseVersionId, summary: baseSummary, examples: baseExamples },
    comparison: {
      candidateAvgScore: candidateSummary.avgScore,
      baseAvgScore: baseSummary.avgScore,
      delta,
      winner: delta > 0 ? 'candidate' : delta < 0 ? 'base' : 'tie',
    },
  }
}

function setEvalRunState(db: Db, r: EvalRunRow, state: EvalRunRow['state'], now: number): void {
  r.state = state
  r.stateChangedAt = now
  r.updatedAt = new Date(now).toISOString()
  void db
}

function advanceEvalRun(db: Db, r: EvalRunRow, now: number): void {
  const held = now - r.stateChangedAt
  if (r.state === 'queued') {
    if (held >= TIMINGS.eval.queued) setEvalRunState(db, r, 'running', now)
    return
  }
  if (r.state === 'running' && held >= TIMINGS.eval.running) {
    r.report = buildEvalReport(r)
    r.candidateSummary = r.report.candidate.summary
    r.baseSummary = r.report.base?.summary ?? null
    r.examplesCount = r.report.candidate.summary.totalCount
    // The run's ONE fee slot (#61): the sum of what its legs were charged.
    r.chargedCny = Number(((r.candidateSummary.chargedCny ?? 0) + (r.baseSummary?.chargedCny ?? 0)).toFixed(4))
    r.reportUri = `models/${r.orgId}/eval-runs/${r.id}/report.json`
    setEvalRunState(db, r, 'completed', now)
  }
}

export function tick(db: Db, now: number): void {
  for (const d of db.deployments) advanceDeployment(db, d, now)
  for (const j of db.jobs) advanceJob(db, j, now)
  for (const r of db.evalRuns) advanceEvalRun(db, r, now)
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
