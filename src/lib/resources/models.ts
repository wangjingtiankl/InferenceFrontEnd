import { apiFetch } from '@/lib/api'
import type { Model, ModelVersion } from '@/types/api'

export type ModelListPage = { models: Model[]; total: number }

export type ModelDetailWire = { model: Model }
export type ModelVersionsWire = { versions: ModelVersion[] }
export type ModelVersionWire = { version: ModelVersion }
export type ModelDeletedWire = { deleted: boolean }

export const modelsKeys = {
  all: (orgId: string | null) => ['models', orgId] as const,
  list: (orgId: string | null) => ['models', orgId, 'list'] as const,
  palette: (orgId: string | null) => ['models', orgId, 'palette'] as const,
  trainableBase: (modelIds: readonly string[]) => (orgId: string | null) => ['models', orgId, 'trainable-base', modelIds] as const,
  detail: (modelId: string) => (orgId: string | null) => ['models', orgId, 'detail', modelId] as const,
  versions: (modelId: string) => (orgId: string | null) => ['models', orgId, 'versions', modelId] as const,
  version: (modelId: string, versionId: string) => (orgId: string | null) => ['models', orgId, 'version', modelId, versionId] as const,
}

export function fetchModels(orgId: string, params?: { limit?: number | string }): Promise<ModelListPage> {
  return apiFetch<ModelListPage>('/models', { orgId, params: params?.limit !== undefined ? { limit: params.limit } : undefined })
}

export async function fetchModel(orgId: string, modelId: string): Promise<Model> {
  return (await apiFetch<ModelDetailWire>(`/models/${modelId}`, { orgId })).model
}

export async function deleteModel(orgId: string, modelId: string): Promise<void> {
  await apiFetch<ModelDeletedWire>(`/models/${modelId}`, { method: 'DELETE', orgId })
}

export async function fetchModelVersions(orgId: string, modelId: string): Promise<ModelVersion[]> {
  return (await apiFetch<ModelVersionsWire>(`/models/${modelId}/versions`, { orgId })).versions
}

export async function fetchModelVersion(orgId: string, modelId: string, versionId: string): Promise<ModelVersion> {
  return (await apiFetch<ModelVersionWire>(`/models/${modelId}/versions/${versionId}`, { orgId })).version
}

export type AdapterVersionInput = {
  blobs: Array<{ sha256: string; size: number; originalPath: string }>
  parentVersionId: string
  tag?: string
}

export async function createAdapterVersion(
  orgId: string,
  modelId: string,
  input: AdapterVersionInput,
): Promise<ModelVersion> {
  return (await apiFetch<ModelVersionWire>(`/models/${modelId}/versions`, {
    method: 'POST',
    orgId,
    body: JSON.stringify({
      blobs: input.blobs,
      lineageType: 'fine_tune',
      parentVersionId: input.parentVersionId,
      ...(input.tag ? { tag: input.tag } : {}),
    }),
  })).version
}
