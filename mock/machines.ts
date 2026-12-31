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
        d.endpointUrl = `https://mock-gateway.local/deployments/${d.id}`
        setDeploymentState(db, d, 'ready', now)
      }
      break
    case 'cold_starting':
      if (held >= TIMINGS.coldStartMs) {
        d.endpointUrl = `https://mock-gateway.local/deployments/${d.id}`
        setDeploymentState(db, d, 'ready', now)
      }
      break
    case 'ready':
      if (held >= TIMINGS.idleAfterMs) setDeploymentState(db, d, 'idle', now)
      break
    case 'idle':
      if (held >= 30_000) setDeploymentState(db, d, 'scaling_down', now)
      break
    case 'scaling_down':
      if (held >= 3000) setDeploymentState(db, d, 'scaled_to_zero', now)
      break
    default:
      break
  }
}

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


function datasetEvalExamples(db: Db, run: EvalRunRow): Array<{ input: string; expected: string }> | null {
  const dataset = db.datasets.find((d) => d.id === run.datasetId)
  if (!dataset) return null
  const match = /blobs\/(.+)$/.exec(dataset.manifestUri)
  if (!match) return null
  const text = db.blobContents.get(match[1]!)
  if (!text) return null
  const rows: Array<{ input: string; expected: string }> = []
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    try {
      const parsed = JSON.parse(trimmed) as { input?: unknown; output?: unknown }
      if (typeof parsed.input === 'string' && parsed.input.length > 0 && typeof parsed.output === 'string' && parsed.output.length > 0) {
        rows.push({ input: parsed.input, expected: parsed.output })
      }
    } catch {
    }
  }
  return rows.length > 0 ? rows : null
}

function fallbackEvalExample(index: number): { input: string; expected: string } {
  return { input: `模拟示例问题 ${index + 1}`, expected: `模拟示例答案 ${index + 1}` }
}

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
    const pass = exp.length > 0 && act.includes(exp)
    return { score: pass ? 1 : 0, detail: `judge verdict: ${pass ? 'PASS' : 'FAIL'}` }
  }
  return exp.length > 0 && act.includes(exp)
    ? { score: 1, detail: 'expected answer found in output' }
    : { score: 0, detail: 'expected answer not found in output' }
}

function legActual(expected: string, pass: boolean): string {
  if (!pass) return 'I do not know.'
  return expected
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
    chargedCny: costCny,
    avgScore,
    passRate: avgScore,
    passedCount,
    totalCount,
  }
}

function wilsonInterval(passed: number, n: number): [number, number] {
  if (n <= 0) return [0, 0]
  const z = 1.96
  const p = passed / n
  const denom = 1 + (z * z) / n
  const centre = (p + (z * z) / (2 * n)) / denom
  const half = ((z / denom) * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n)))
  return [Number((centre - half).toFixed(4)), Number((centre + half).toFixed(4))]
}

export function buildEvalReport(db: Db, run: EvalRunRow): EvalReportRow {
  const gpu = GPU_CATALOG.find((g) => g.id === run.gpuType) ?? GPU_CATALOG[0]!
  const count = Math.max(1, run.examplesCount)
  const datasetRows = datasetEvalExamples(db, run)
  const candidateExamples: EvalExampleScoreRow[] = []
  const baseExamples: EvalExampleScoreRow[] = []
  for (let i = 0; i < count; i++) {
    const qa = datasetRows ? datasetRows[i % datasetRows.length]! : fallbackEvalExample(i)
    const scorer = run.scorer
    const candidatePass = hashInt(`${run.id}:candidate:${i}:${qa.input}`) % 100 < 72
    const cActual = legActual(qa.expected, candidatePass)
    const cScore = scoreEvalExample(qa.expected, cActual, scorer)
    candidateExamples.push({ index: i, input: qa.input, expected: qa.expected, actual: cActual, score: cScore.score, detail: cScore.detail })
    if (run.mode === 'paired') {
      const basePass = hashInt(`${run.id}:base:${i}:${qa.input}`) % 100 < 58
      const bActual = legActual(qa.expected, basePass)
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
    r.report = buildEvalReport(db, r)
    r.candidateSummary = r.report.candidate.summary
    r.baseSummary = r.report.base?.summary ?? null
    r.examplesCount = r.report.candidate.summary.totalCount
    r.chargedCny = r.quote
      ? Number((r.quote.priceCents / 100).toFixed(4))
      : Number(((r.candidateSummary.chargedCny ?? 0) + (r.baseSummary?.chargedCny ?? 0)).toFixed(4))
    r.reportUri = `models/${r.orgId}/eval-runs/${r.id}/report.json`
    setEvalRunState(db, r, 'completed', now)
  }
}

export function tick(db: Db, now: number): void {
  for (const d of db.deployments) advanceDeployment(db, d, now)
  for (const j of db.jobs) advanceJob(db, j, now)
  for (const r of db.evalRuns) advanceEvalRun(db, r, now)
  for (const v of db.versions) {
    if (v.lifecycleState === 'validating' && now - new Date(v.createdAt).getTime() >= TIMINGS.versionValidationMs) {
      v.lifecycleState = 'available'
      v.updatedAt = new Date(now).toISOString()
      const model = db.models.find((m) => m.id === v.modelId)
      if (!v.detectionResult) v.detectionResult = detectFromName(model?.name ?? 'unknown-model')
      if (model && !model.defaultVersionId) model.defaultVersionId = v.id
    }
  }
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
