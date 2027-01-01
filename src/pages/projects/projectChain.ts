import type { Deployment, EvalRun, TrainingJob } from '@/types/api'

export type ProjectChainInput = {
  trainingTotal: number
  trainingCompleted: number
  trainingActive: number
  evalTotal: number
  evalCompleted: number
  evalActive: number
  deployTotal: number
  deployReady: number
}

export type ChainStepState = 'done' | 'active' | 'todo'

export type ProjectNextId = 'dataset' | 'training' | 'eval' | 'serve' | 'inspect' | 'done'

export type ProjectChain = {
  training: ChainStepState
  eval: ChainStepState
  serve: ChainStepState
  next: ProjectNextId
}

function step(done: boolean, active: boolean): ChainStepState {
  if (done) return 'done'
  if (active) return 'active'
  return 'todo'
}

export function deriveProjectChain(input: ProjectChainInput): ProjectChain {
  const training = step(
    input.trainingCompleted > 0,
    input.trainingActive > 0 || input.trainingTotal > 0,
  )
  const evalStep = step(
    input.evalCompleted > 0,
    input.evalActive > 0 || input.evalTotal > 0,
  )
  const serve = step(input.deployReady > 0, input.deployTotal > 0)

  let next: ProjectNextId
  if (input.deployReady > 0) next = 'done'
  else if (input.deployTotal > 0) next = 'inspect'
  else if (input.evalCompleted > 0) next = 'serve'
  else if (input.trainingCompleted > 0) next = 'eval'
  else if (input.trainingTotal > 0) next = 'training'
  else next = 'dataset'

  return { training, eval: evalStep, serve, next }
}

export type VersionHistoryRow = {
  job: TrainingJob
  outputVersionId: string
  evals: EvalRun[]
  deployments: Deployment[]
  trainingCents: number | null
  evalChargedCny: number | null
}

export function deriveVersionHistory(
  jobs: readonly TrainingJob[],
  runs: readonly EvalRun[],
  deployments: readonly Deployment[],
): VersionHistoryRow[] {
  const rows: VersionHistoryRow[] = []
  for (const job of jobs) {
    const outputVersionId = job.outputVersionId
    if (!outputVersionId) continue
    const evals = runs.filter((r) => r.candidateVersionId === outputVersionId)
    rows.push({
      job,
      outputVersionId,
      evals,
      deployments: deployments.filter((d) => d.versionId === outputVersionId),
      trainingCents: job.quote?.priceCents ?? null,
      evalChargedCny: evals.reduce<number | null>((sum, r) => r.chargedCny == null ? sum : (sum ?? 0) + r.chargedCny, null),
    })
  }
  return rows.sort((a, b) => b.job.createdAt.localeCompare(a.job.createdAt))
}

export function deriveDirectDeployments(
  jobs: readonly TrainingJob[],
  deployments: readonly Deployment[],
): Deployment[] {
  const outputs = new Set(
    jobs.map((j) => j.outputVersionId).filter((v): v is string => !!v),
  )
  return deployments.filter((d) => !outputs.has(d.versionId))
}

export type DatasetRef = {
  datasetId: string
  trainingUses: number
  evalUses: number
}

export function deriveDatasetRefs(
  jobs: readonly TrainingJob[],
  runs: readonly EvalRun[],
): DatasetRef[] {
  const byId = new Map<string, DatasetRef>()
  const bump = (datasetId: string | null | undefined, kind: 'trainingUses' | 'evalUses') => {
    if (!datasetId) return
    const row = byId.get(datasetId) ?? { datasetId, trainingUses: 0, evalUses: 0 }
    row[kind] += 1
    byId.set(datasetId, row)
  }
  for (const j of jobs) bump(j.datasetId, 'trainingUses')
  for (const r of runs) bump(r.datasetId, 'evalUses')
  return [...byId.values()].sort((a, b) => a.datasetId.localeCompare(b.datasetId))
}
