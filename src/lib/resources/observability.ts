// Resource module — observability (/observability). React-free.
// Shapes: /usage → { records: [...] } (peeler's 'records' collection key → hourly array);
// /deployments/:id → { deployment: {...metrics, series} } ('deployment' singleton → row);
// /training/:id → { job: {...} } ('job' singleton → row). None need endpoint-specific unwraps.
import { apiFetch } from '@/lib/api'

export const observabilityKeys = {
  /** Legacy keys put the committed range/id AFTER the org slot — builder form. */
  usage: (from: string, to: string) => (orgId: string | null) => ['observability-usage', orgId, from, to] as unknown[],
  deployment: (deploymentId: string) => (orgId: string | null) => ['observability-deployment', orgId, deploymentId] as unknown[],
  training: (jobId: string) => (orgId: string | null) => ['observability-training', orgId, jobId] as unknown[],
}

export function fetchObservabilityUsage(orgId: string, from?: string, to?: string): Promise<unknown> {
  return apiFetch<unknown>('/observability/usage', {
    orgId,
    params: {
      startDate: from ? new Date(from + 'T00:00:00Z').toISOString() : undefined,
      endDate: to ? new Date(to + 'T23:59:59.999Z').toISOString() : undefined,
    },
  })
}

export function fetchObservabilityDeployment(orgId: string, deploymentId: string): Promise<unknown> {
  return apiFetch<unknown>(`/observability/deployments/${deploymentId}`, { orgId })
}

export function fetchObservabilityTraining(orgId: string, jobId: string): Promise<unknown> {
  return apiFetch<unknown>(`/observability/training/${jobId}`, { orgId })
}
