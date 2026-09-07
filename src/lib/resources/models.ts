// Resource module — model registry (/models) + version listing. React-free.
// Shapes: GET /models → { models: Model[] }; GET /models/:id → { model }; versions → { versions } /
// { version }. The generic peeler (src/lib/transport.ts) owns all of these — no endpoint-specific
// unwrap needed here.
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

export function fetchModels(orgId: string, params?: { limit?: number | string }): Promise<Model[]> {
  return apiFetch<Model[]>('/models', { orgId, params: params?.limit !== undefined ? { limit: params.limit } : undefined })
}

export function fetchModel(orgId: string, modelId: string): Promise<Model> {
  return apiFetch<Model>(`/models/${modelId}`, { orgId })
}

export function createModel(orgId: string, payload: { name: string; description?: string }): Promise<Model> {
  return apiFetch<Model>('/models', { method: 'POST', orgId, body: JSON.stringify(payload) })
}

export function fetchModelVersions(orgId: string, modelId: string): Promise<ModelVersion[]> {
  return apiFetch<ModelVersion[]>(`/models/${modelId}/versions`, { orgId })
}

export function fetchModelVersion(orgId: string, modelId: string, versionId: string): Promise<ModelVersion> {
  return apiFetch<ModelVersion>(`/models/${modelId}/versions/${versionId}`, { orgId })
}

// POST /models/:m/versions — body is either {manifestUri, tag?, lineageType?} for
// pre-staged manifests or {blobs, tag?, lineageType?} (backend assembles the manifest).
export function createModelVersion(
  orgId: string,
  modelId: string,
  payload: Record<string, unknown>,
): Promise<ModelVersion> {
  return apiFetch<ModelVersion>(`/models/${modelId}/versions`, {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
}
