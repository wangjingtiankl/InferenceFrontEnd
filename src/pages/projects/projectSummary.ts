import type { Deployment, EvalRun, TrainingJob } from '@/types/api'
import { deploymentTermExpired } from '@/lib/deploymentView'

export type ProjectSummary = {
  trainingQuotedCents: number | null
  trainingMissing: number
  trainingReserved: number
  trainingCount: number
  evalChargedCny: number | null
  evalMissing: number
  evalCount: number
}

export function deriveProjectSummary(
  jobs: readonly TrainingJob[],
  runs: readonly EvalRun[],
): ProjectSummary {
  let trainingQuotedCents = 0
  let trainingKnown = false
  let trainingMissing = 0
  let trainingReserved = 0
  let trainingCount = 0
  for (const job of jobs) {
    if (job.state !== 'completed') continue
    trainingCount += 1
    if (job.quote?.chargedOn === 'job_completion' && job.quote.priceCents != null) {
      trainingQuotedCents += job.quote.priceCents
      trainingKnown = true
    } else if (job.quote?.chargedOn === 'reserved_window') {
      trainingReserved += 1
    } else {
      trainingMissing += 1
    }
  }

  let evalChargedCny = 0
  let evalKnown = false
  let evalMissing = 0
  let evalCount = 0
  for (const run of runs) {
    if (run.state !== 'completed') continue
    evalCount += 1
    if (run.chargedCny != null) {
      evalChargedCny += run.chargedCny
      evalKnown = true
    } else {
      evalMissing += 1
    }
  }

  return {
    trainingQuotedCents: trainingKnown ? trainingQuotedCents : null,
    trainingMissing,
    trainingReserved,
    trainingCount,
    evalChargedCny: evalKnown ? evalChargedCny : null,
    evalMissing,
    evalCount,
  }
}

export type LatestEvalScenario =
  | 'noOutput'
  | 'none'
  | 'oldOnly'
  | 'inProgress'
  | 'inconclusive'
  | 'tie'
  | 'baseWin'
  | 'candidateWin'

export type LatestEvalDerivation = {
  scenario: LatestEvalScenario
  matchedRunId: string | null
}

export function deriveLatestEvalScenario(input: {
  outputVersionId: string | null | undefined
  runs: readonly EvalRun[]
  winner: 'candidate' | 'base' | 'tie' | null
}): LatestEvalDerivation {
  const { outputVersionId, runs, winner } = input
  if (!outputVersionId) return { scenario: 'noOutput', matchedRunId: null }

  const forOutput = runs.filter((r) => r.candidateVersionId === outputVersionId)
  const byNewest = (a: EvalRun, b: EvalRun) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
  const active = forOutput
    .filter((r) => r.state !== 'completed' && r.state !== 'failed')
    .sort(byNewest)[0]
  if (active) return { scenario: 'inProgress', matchedRunId: active.id }

  const completedPaired = forOutput
    .filter((r) => r.state === 'completed' && !!r.baseVersionId)
    .sort(byNewest)[0]
  if (completedPaired) {
    if (winner === 'candidate') return { scenario: 'candidateWin', matchedRunId: completedPaired.id }
    if (winner === 'base') return { scenario: 'baseWin', matchedRunId: completedPaired.id }
    if (winner === 'tie') return { scenario: 'tie', matchedRunId: completedPaired.id }
    return { scenario: 'inconclusive', matchedRunId: completedPaired.id }
  }

  const completedAny = forOutput.filter((r) => r.state === 'completed').sort(byNewest)[0]
  if (completedAny) return { scenario: 'inconclusive', matchedRunId: completedAny.id }

  if (runs.some((r) => r.state === 'completed')) return { scenario: 'oldOnly', matchedRunId: null }
  return { scenario: 'none', matchedRunId: null }
}

export type LatestDeploymentSummary = {
  total: number
  ready: number
  latestState: Deployment['state'] | null
  latestTermExpired: boolean
}

export function summarizeDeployments(
  deployments: readonly Deployment[],
  now: number = Date.now(),
): LatestDeploymentSummary {
  const latest = [...deployments].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))[0]
  return {
    total: deployments.length,
    ready: deployments.filter((d) => d.state === 'ready' && !deploymentTermExpired(d, now)).length,
    latestState: latest?.state ?? null,
    latestTermExpired: latest ? deploymentTermExpired(latest, now) : false,
  }
}
