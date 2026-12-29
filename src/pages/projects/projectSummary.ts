import type { Deployment, EvalRun, TrainingJob } from '@/types/api'

export type ProjectSummary = {
  trainingSettledCents: number | null
  trainingMissing: number
  trainingCount: number
  evalChargedCents: number | null
  evalMissing: number
  evalCount: number
}

export function deriveProjectSummary(
  jobs: readonly TrainingJob[],
  runs: readonly EvalRun[],
): ProjectSummary {
  let trainingSettledCents = 0
  let trainingKnown = false
  let trainingMissing = 0
  let trainingCount = 0
  for (const job of jobs) {
    if (job.state !== 'completed') continue
    trainingCount += 1
    if (job.quote?.chargedOn === 'job_completion' && job.quote.priceCents != null) {
      trainingSettledCents += job.quote.priceCents
      trainingKnown = true
    } else {
      trainingMissing += 1
    }
  }

  let evalChargedCents = 0
  let evalKnown = false
  let evalMissing = 0
  let evalCount = 0
  for (const run of runs) {
    if (run.state !== 'completed') continue
    evalCount += 1
    if (run.chargedCny != null) {
      evalChargedCents += run.chargedCny
      evalKnown = true
    } else {
      evalMissing += 1
    }
  }

  return {
    trainingSettledCents: trainingKnown ? trainingSettledCents : null,
    trainingMissing,
    trainingCount,
    evalChargedCents: evalKnown ? evalChargedCents : null,
    evalMissing,
    evalCount,
  }
}

export type LatestDeploymentSummary = {
  total: number
  ready: number
  latestState: Deployment['state'] | null
}

export function summarizeDeployments(deployments: readonly Deployment[]): LatestDeploymentSummary {
  const latest = [...deployments].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))[0]
  return {
    total: deployments.length,
    ready: deployments.filter((d) => d.state === 'ready').length,
    latestState: latest?.state ?? null,
  }
}
