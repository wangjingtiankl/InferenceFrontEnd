import { apiFetch } from '@/lib/api'
import type { Dataset } from '@/types/api'

export type DatasetListPage = { datasets: Dataset[]; total: number }

export type DatasetCreateWire = { dataset: Dataset }
export type DatasetDeletedWire = { deleted: boolean }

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
