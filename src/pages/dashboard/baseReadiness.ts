import { isTrainableBase } from '@/pages/training/constants'

export type VersionLike = { lifecycleState?: unknown; detectionResult?: unknown }

export async function findTrainableBase(
  modelIds: readonly string[],
  fetchVersions: (modelId: string) => Promise<readonly VersionLike[]>,
): Promise<boolean> {
  for (const modelId of modelIds) {
    const versions = await fetchVersions(modelId)
    const eligible = versions.some(
      (v) => v.lifecycleState === 'available' && isTrainableBase(v.detectionResult),
    )
    if (eligible) return true
  }
  return false
}
