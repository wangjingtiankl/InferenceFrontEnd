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

export async function fetchObservabilityDeployment(orgId: string, deploymentId: string): Promise<ObservabilityDeploymentStatus> {
  return (await apiFetch<{ deployment: ObservabilityDeploymentStatus }>(`/observability/deployments/${deploymentId}`, { orgId })).deployment
}

export function fetchObservabilityTraining(orgId: string, jobId: string): Promise<{ job: ObservabilityTrainingProgress }> {
  return apiFetch<{ job: ObservabilityTrainingProgress }>(`/observability/training/${jobId}`, { orgId })
}
