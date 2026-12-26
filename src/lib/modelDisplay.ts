import { useQueries } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { useOrgQuery } from '@/lib/queries'
import { fetchModels, fetchModelVersions, modelsKeys } from '@/lib/resources/models'
import type { Model, ModelVersion } from '@/types/api'

export function versionSuffix(version: Pick<ModelVersion, 'versionNumber' | 'tag'> | null | undefined): string {
  if (!version) return ''
  const parts: string[] = []
  if (typeof version.versionNumber === 'number') parts.push(`#${version.versionNumber}`)
  if (version.tag) parts.push(version.tag)
  return parts.length > 0 ? ` · ${parts.join(' · ')}` : ''
}

export function resolveVersionDisplay(
  models: readonly Model[],
  versionsByModelId: ReadonlyMap<string, readonly ModelVersion[]>,
  versionId: string | null | undefined,
): string | null {
  const target = versionId?.trim()
  if (!target) return null
  for (const model of models) {
    if (model.defaultVersionId !== target) continue
    const version = (versionsByModelId.get(model.id) ?? []).find((v) => v.id === target)
    const name = model.name?.trim() || model.id
    return `${name}${versionSuffix(version)}`
  }
  for (const [modelId, versions] of versionsByModelId) {
    const version = versions.find((v) => v.id === target)
    if (!version) continue
    const model = models.find((m) => m.id === modelId)
    const name = model?.name?.trim() || modelId
    return `${name}${versionSuffix(version)}`
  }
  return null
}

export function useVersionModelDisplay(versionIds: readonly (string | null | undefined)[]): Map<string, string> {
  const activeOrgId = useOrg((s) => s.activeOrgId)
  const unique = [...new Set(versionIds.map((v) => v?.trim()).filter((v): v is string => !!v))]
  const modelsQ = useOrgQuery(modelsKeys.list, (orgId) => fetchModels(orgId), { enabled: unique.length > 0 })
  const models = modelsQ.data?.models ?? []
  const unresolved = unique.filter((id) => !models.some((m) => m.defaultVersionId === id))
  const needVersions = modelsQ.isSuccess && unresolved.length > 0
  const versionQueries = useQueries({
    queries: models.map((model) => ({
      queryKey: modelsKeys.versions(model.id)(activeOrgId),
      queryFn: () => fetchModelVersions(activeOrgId as string, model.id),
      enabled: needVersions && !!activeOrgId,
    })),
  })
  const versionsByModelId = new Map<string, readonly ModelVersion[]>()
  models.forEach((model, i) => {
    const data = versionQueries[i]?.data
    if (data) versionsByModelId.set(model.id, data)
  })
  const display = new Map<string, string>()
  for (const id of unique) {
    const resolved = resolveVersionDisplay(models, versionsByModelId, id)
    if (resolved) display.set(id, resolved)
  }
  return display
}
