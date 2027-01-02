import { apiFetch } from '@/lib/api'
import type { Deployment, DeploymentFailure, DeploymentPlan, DeploymentTimeline } from '@/types/api'

export type DeploymentListPage = { deployments: Deployment[]; total: number }

export type DeploymentDetailWire = { deployment: Deployment }
export type MeteredEligibilityWire = { meteredCreateAllowed: boolean }
export type DeploymentDeletedWire = { deleted: boolean }

export const deploymentsKeys = {
  all: (orgId: string | null) => ['deployments', orgId] as const,
  list: (orgId: string | null) => ['deployments', orgId, 'list'] as const,
  listByProject: (projectId: string) =>
    (orgId: string | null) => ['deployments', orgId, 'list', 'project', projectId] as const,
  stateTotal: (state: string) => (orgId: string | null) => ['deployments', orgId, 'list', 'stateTotal', state] as const,
  meteredEligibility: (orgId: string | null) => ['deployments', orgId, 'metered-eligibility'] as const,
  recent: (orgId: string | null) => ['deployments', orgId, 'recent'] as const,
  palette: (orgId: string | null) => ['deployments', orgId, 'palette'] as const,
  detail: (deploymentId: string) => (orgId: string | null) => ['deployments', orgId, 'detail', deploymentId] as const,
  timeline: (deploymentId: string) => (orgId: string | null) => ['deployments', orgId, 'timeline', deploymentId] as const,
  failure: (deploymentId: string) => (orgId: string | null) => ['deployments', orgId, 'failure', deploymentId] as const,
  serverlessPanel: (deploymentId: string | null) => (orgId: string | null) =>
    ['deployments', orgId, 'serverless', deploymentId] as const,
  reservedPrice: (deploymentId: string) => (orgId: string | null) =>
    ['deployments', orgId, 'reserved-price', deploymentId] as const,
  reservedOptions: (params: { modelId: string; versionId: string }) => (orgId: string | null) =>
    ['deployments', orgId, 'reserved-options', params.modelId, params.versionId] as const,
}

export function fetchDeployments(
  orgId: string,
  params?: { state?: string; limit?: number | string; projectId?: string },
): Promise<DeploymentListPage> {
  return apiFetch<DeploymentListPage>('/deployments', {
    orgId,
    params: { state: params?.state, limit: params?.limit, projectId: params?.projectId },
  })
}

export async function createMeteredDeployment(
  orgId: string,
  payload: {
    modelId: string
    versionId: string
    name: string
    plan: DeploymentPlan
    idleTimeoutSeconds?: number
  },
): Promise<Deployment> {
  return (
    await apiFetch<DeploymentDetailWire>('/deployments', {
      method: 'POST',
      orgId,
      body: JSON.stringify(payload),
    })
  ).deployment
}

export async function fetchMeteredEligibility(orgId: string): Promise<boolean> {
  return (await apiFetch<MeteredEligibilityWire>('/deployments/metered-eligibility', { orgId }))
    .meteredCreateAllowed
}

export async function fetchDeployment(orgId: string, deploymentId: string): Promise<Deployment> {
  return (await apiFetch<DeploymentDetailWire>(`/deployments/${deploymentId}`, { orgId })).deployment
}

export function fetchDeploymentTimeline(orgId: string, deploymentId: string): Promise<DeploymentTimeline> {
  return apiFetch<DeploymentTimeline>(`/deployments/${deploymentId}/timeline`, { orgId })
}

export function fetchDeploymentFailure(orgId: string, deploymentId: string): Promise<DeploymentFailure> {
  return apiFetch<DeploymentFailure>(`/deployments/${deploymentId}/failure`, { orgId })
}

export async function startDeployment(orgId: string, deploymentId: string): Promise<Deployment> {
  return (await apiFetch<DeploymentDetailWire>(`/deployments/${deploymentId}`, {
    method: 'PATCH',
    orgId,
    body: JSON.stringify({ action: 'start' }),
  })).deployment
}

export async function deleteDeployment(orgId: string, deploymentId: string): Promise<void> {
  await apiFetch<DeploymentDeletedWire>(`/deployments/${deploymentId}`, { method: 'DELETE', orgId })
}
