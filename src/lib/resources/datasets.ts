// Resource module — datasets (/datasets). React-free.
// Shapes: list → { datasets }; create → { dataset } (both peeled by the generic peeler).
import { apiFetch } from '@/lib/api'
import type { Dataset } from '@/types/api'

export const datasetsKeys = {
  list: ['datasets'] as unknown[],
}

export function fetchDatasets(orgId: string): Promise<Dataset[]> {
  return apiFetch<Dataset[]>('/datasets', { orgId })
}

export function createDataset(orgId: string, payload: Record<string, unknown>): Promise<Dataset> {
  return apiFetch<Dataset>('/datasets', { method: 'POST', orgId, body: JSON.stringify({ orgId, ...payload }) })
}
