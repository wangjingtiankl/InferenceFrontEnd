// Resource module — model registry (/models) + version listing. React-free.
// Post-envelope wire shapes: GET /models → { models: Model[] }; GET/PATCH
// /models/:id → { model }; versions → { versions } / { version }.
import { apiFetch } from '@/lib/api'
import type { Model, ModelVersion } from '@/types/api'

export const modelsKeys = {
  list: ['models'] as unknown[],
  palette: ['palette-models'] as unknown[],
  detail: (modelId: string) => ['model', modelId] as unknown[],
  versions: (modelId: string) => ['model-versions', modelId] as unknown[],
  versionsList: (modelId: string) => ['model-versions-list', modelId] as unknown[],
  version: (modelId: string, versionId: string) => ['model-version', modelId, versionId] as unknown[],
}

export async function fetchModels(orgId: string, params?: { limit?: number | string }): Promise<Model[]> {
  const w = await apiFetch<{ models: Model[] }>('/models', { orgId, params: params?.limit !== undefined ? { limit: params.limit } : undefined })
  return w.models
}

export async function fetchModel(orgId: string, modelId: string): Promise<Model> {
  return (await apiFetch<{ model: Model }>(`/models/${modelId}`, { orgId })).model
}

export async function createModel(orgId: string, payload: { name: string; description?: string }): Promise<Model> {
  return (await apiFetch<{ model: Model }>('/models', { method: 'POST', orgId, body: JSON.stringify(payload) })).model
}

export async function fetchModelVersions(orgId: string, modelId: string): Promise<ModelVersion[]> {
  return (await apiFetch<{ versions: ModelVersion[] }>(`/models/${modelId}/versions`, { orgId })).versions
}

export async function fetchModelVersion(orgId: string, modelId: string, versionId: string): Promise<ModelVersion> {
  return (await apiFetch<{ version: ModelVersion }>(`/models/${modelId}/versions/${versionId}`, { orgId })).version
}

// POST /models/:m/versions — body is either {manifestUri, tag?, lineageType?} for
// pre-staged manifests or {blobs, tag?, lineageType?} (backend assembles the manifest).
export async function createModelVersion(
  orgId: string,
  modelId: string,
  payload: Record<string, unknown>,
): Promise<ModelVersion> {
  return (await apiFetch<{ version: ModelVersion }>(`/models/${modelId}/versions`, {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })).version
}
