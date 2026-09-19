// Resource module — observability (/observability). React-free.
// Peeled shapes (all from the generated OpenAPI contract):
// /usage → {usage: {inference, training, storage: UsageBreakdown}, advancedAccess:
// {granted}} — two object keys, no array → peeler keeps the whole envelope.
// /deployments/:id → {deployment: {…, name}} → 'deployment' singleton + 'name'
// guard → bare ObservabilityDeploymentStatus.
// /training/:id → {job: {…}} — the job object carries jobId (not id/name), so the
// 'job' singleton guard does NOT fire and the {job: …} wrapper survives peeling.
import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'

export type UsageBreakdown = components['schemas']['UsageBreakdown']
export type ObservabilityDeploymentStatus = components['schemas']['ObservabilityDeploymentStatus']
export type ObservabilityTrainingProgress = components['schemas']['ObservabilityTrainingProgress']

export type ObservabilityUsage = {
  usage: {
    inference: UsageBreakdown
    training: UsageBreakdown
    storage: UsageBreakdown
  }
  advancedAccess: { granted: boolean }
}

export const observabilityKeys = {
  /** Legacy keys put the committed range/id AFTER the org slot — builder form. */
  usage: (from: string, to: string) => (orgId: string | null) => ['observability-usage', orgId, from, to] as unknown[],
  deployment: (deploymentId: string) => (orgId: string | null) => ['observability-deployment', orgId, deploymentId] as unknown[],
  training: (jobId: string) => (orgId: string | null) => ['observability-training', orgId, jobId] as unknown[],
}

export function fetchObservabilityUsage(orgId: string, from?: string, to?: string): Promise<ObservabilityUsage> {
  return apiFetch<ObservabilityUsage>('/observability/usage', {
    orgId,
    params: {
      startDate: from ? new Date(from + 'T00:00:00Z').toISOString() : undefined,
      endDate: to ? new Date(to + 'T23:59:59.999Z').toISOString() : undefined,
    },
  })
}

export function fetchObservabilityDeployment(orgId: string, deploymentId: string): Promise<ObservabilityDeploymentStatus> {
  return apiFetch<ObservabilityDeploymentStatus>(`/observability/deployments/${deploymentId}`, { orgId })
}

export function fetchObservabilityTraining(orgId: string, jobId: string): Promise<{ job: ObservabilityTrainingProgress }> {
  return apiFetch<{ job: ObservabilityTrainingProgress }>(`/observability/training/${jobId}`, { orgId })
}
