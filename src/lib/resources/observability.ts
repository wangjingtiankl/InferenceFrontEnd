// Resource module — observability (/observability). React-free.
// Post-envelope shapes (all from the generated OpenAPI contract):
// /usage → {usage: {inference, training, storage: UsageBreakdown}, advancedAccess:
// {granted}} — the data payload IS ObservabilityUsage, returned whole.
// /deployments/:id → {deployment: {…}} — dug to ObservabilityDeploymentStatus.
// /training/:id → {job: {…}} — the {job} wrapper is the declared response type.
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

// Key contract: [domain, orgId, leaf, ...params] — see OrgQueryKey in @/lib/queries.
export const observabilityKeys = {
  all: (orgId: string | null) => ['observability', orgId] as const,
  usage: (from: string, to: string) => (orgId: string | null) => ['observability', orgId, 'usage', from, to] as const,
  deployment: (deploymentId: string) => (orgId: string | null) => ['observability', orgId, 'deployment', deploymentId] as const,
  training: (jobId: string) => (orgId: string | null) => ['observability', orgId, 'training', jobId] as const,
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

export async function fetchObservabilityDeployment(orgId: string, deploymentId: string): Promise<ObservabilityDeploymentStatus> {
  return (await apiFetch<{ deployment: ObservabilityDeploymentStatus }>(`/observability/deployments/${deploymentId}`, { orgId })).deployment
}

export function fetchObservabilityTraining(orgId: string, jobId: string): Promise<{ job: ObservabilityTrainingProgress }> {
  return apiFetch<{ job: ObservabilityTrainingProgress }>(`/observability/training/${jobId}`, { orgId })
}
