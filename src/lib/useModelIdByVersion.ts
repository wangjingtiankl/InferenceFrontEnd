import { useQueries } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { useOrgQuery } from '@/lib/queries'
import { fetchModels, fetchModelVersions, modelsKeys } from '@/lib/resources/models'

export function useModelIdByVersion(versionId: string | null | undefined, enabled = true): string | null {
  const target = versionId?.trim() ? versionId.trim() : null
  const activeOrgId = useOrg((s) => s.activeOrgId)
  const modelsQ = useOrgQuery(modelsKeys.list, (orgId) => fetchModels(orgId), {
    enabled: enabled && !!target,
  })
  const models = modelsQ.data?.models ?? []
  const byDefault = target ? models.find((m) => m.defaultVersionId === target) : undefined
  const versionQueries = useQueries({
    queries: models.map((model) => ({
      queryKey: modelsKeys.versions(model.id)(activeOrgId),
      queryFn: () => fetchModelVersions(activeOrgId as string, model.id),
      enabled: enabled && !!target && !!activeOrgId && !byDefault,
    })),
  })
  if (!target) return null
  if (byDefault) return byDefault.id
  for (let i = 0; i < models.length; i += 1) {
    const hit = versionQueries[i]?.data?.find((v) => v.id === target)
    if (hit) return hit.modelId || models[i]!.id
  }
  return null
}
