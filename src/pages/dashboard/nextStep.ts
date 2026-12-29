export type DashboardCounts = {
  models: number
  versionedModels: number
  datasets: number
  jobs: number
  evalRuns: number
  deployments: number
}

export type NextStepId =
  | 'dataset'
  | 'models'
  | 'deployBase'
  | 'training'
  | 'eval'
  | 'deployTuned'
  | 'playground'

export const NEXT_STEP_TO: Record<NextStepId, string> = {
  dataset: '/datasets',
  models: '/models',
  deployBase: '/deployments?new=1',
  training: '/training',
  eval: '/eval',
  deployTuned: '/deployments?new=1',
  playground: '/playground',
}

export function isReturningOrg(counts: DashboardCounts): boolean {
  return (
    counts.models > 0 ||
    counts.datasets > 0 ||
    counts.jobs > 0 ||
    counts.evalRuns > 0 ||
    counts.deployments > 0
  )
}

export function deriveNextStep(counts: DashboardCounts): NextStepId {
  if (counts.deployments > 0) return 'playground'
  if (counts.evalRuns > 0) return 'deployTuned'
  if (counts.jobs > 0) return 'eval'
  if (counts.datasets > 0) return 'training'
  if (counts.versionedModels > 0) return 'deployBase'
  if (counts.models > 0) return 'models'
  return 'dataset'
}
