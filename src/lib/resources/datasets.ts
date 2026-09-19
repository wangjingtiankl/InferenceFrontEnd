// Resource module — datasets (/datasets). React-free.
// Post-envelope wire shapes: list → { datasets }; create → { dataset }.
import { apiFetch } from '@/lib/api'
import type { Dataset } from '@/types/api'

// Key contract: [domain, orgId, leaf, ...params] — see OrgQueryKey in @/lib/queries.
export const datasetsKeys = {
  all: (orgId: string | null) => ['datasets', orgId] as const,
  list: (orgId: string | null) => ['datasets', orgId, 'list'] as const,
}

export async function fetchDatasets(orgId: string): Promise<Dataset[]> {
  return (await apiFetch<{ datasets: Dataset[] }>('/datasets', { orgId })).datasets
}

export async function createDataset(orgId: string, payload: Record<string, unknown>): Promise<Dataset> {
  return (await apiFetch<{ dataset: Dataset }>('/datasets', { method: 'POST', orgId, body: JSON.stringify({ orgId, ...payload }) })).dataset
}
