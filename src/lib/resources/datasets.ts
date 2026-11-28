// Resource module — datasets (/datasets). React-free.
// Post-envelope wire shapes: list → { datasets; total } (total = full
// org-scoped count, NOT capped by limit); create → { dataset }.
import { apiFetch } from '@/lib/api'
import type { Dataset } from '@/types/api'

/** Peeled shape of GET /datasets — the list page as served: rows + org total. */
export type DatasetListPage = { datasets: Dataset[]; total: number }

/**
 * The wire WRAPPER of the create answer — declared here (not inline at the call
 * site) so the wire contract can be checked against the backend's openapi.yaml:
 * a renamed wrapper key breaks the build instead of reaching the screen as an
 * undefined read. See src/types/wire-contract.ts.
 */
export type DatasetCreateWire = { dataset: Dataset }
export type DatasetDeletedWire = { deleted: boolean }

// Key contract: [domain, orgId, leaf, ...params] — see OrgQueryKey in @/lib/queries.
export const datasetsKeys = {
  all: (orgId: string | null) => ['datasets', orgId] as const,
  list: (orgId: string | null) => ['datasets', orgId, 'list'] as const,
}

export function fetchDatasets(orgId: string): Promise<DatasetListPage> {
  return apiFetch<DatasetListPage>('/datasets', { orgId })
}

export async function createDataset(orgId: string, payload: Record<string, unknown>): Promise<Dataset> {
  return (await apiFetch<DatasetCreateWire>('/datasets', { method: 'POST', orgId, body: JSON.stringify({ orgId, ...payload }) })).dataset
}

export async function deleteDataset(orgId: string, datasetId: string): Promise<void> {
  await apiFetch<DatasetDeletedWire>(`/datasets/${datasetId}`, { method: 'DELETE', orgId })
}
