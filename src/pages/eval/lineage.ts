import type { TrainingJob } from '@/types/api'

type Source = Pick<TrainingJob, 'outputVersionId' | 'baseVersionId' | 'datasetId'>

export function trainingDatasets(jobs: readonly Source[] | undefined, candidate?: string, base?: string | null) {
  const datasets = new Set<string>()
  if (!jobs?.length || !candidate) return datasets
  const source = new Map(jobs.map(job => [job.outputVersionId, job]))
  for (let version of [candidate, base]) {
    while (version) {
      const parent = source.get(version)
      if (!parent) break
      source.delete(version)
      datasets.add(parent.datasetId)
      version = parent.baseVersionId
    }
  }
  return datasets
}
