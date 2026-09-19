// Resource module — deployment lifecycle (/deployments). React-free.
// Post-envelope wire shapes: list → { deployments }; detail/mutations →
// { deployment }; DELETE → { deleted: true } (void for callers).
import { apiFetch } from '@/lib/api'
import type { Deployment, DeploymentTimeline } from '@/types/api'

export const deploymentsKeys = {
  list: ['deployments'] as unknown[],
  recent: ['deployments-recent'] as unknown[],
  palette: ['palette-deployments'] as unknown[],
  /** Detail key — org is appended last by useOrgQuery. */
  detail: (deploymentId: string) => ['deployment', deploymentId] as unknown[],
  /** Timeline key — org is appended last by useOrgQuery. */
  timeline: (deploymentId: string) => ['deployment-timeline', deploymentId] as unknown[],
  /** Serverless-panel key: the deployment id sits after the org slot (legacy shape, keep verbatim). */
  serverlessPanel: (deploymentId: string | null) => (orgId: string | null) => ['serverless-deployment', orgId, deploymentId] as unknown[],
}

export async function fetchDeployments(orgId: string, params?: { limit?: number | string }): Promise<Deployment[]> {
  const w = await apiFetch<{ deployments: Deployment[] }>('/deployments', { orgId, params: params?.limit !== undefined ? { limit: params.limit } : undefined })
  return w.deployments
}

// GET /deployments/:id → { deployment }
export async function fetchDeployment(orgId: string, deploymentId: string): Promise<Deployment> {
  return (await apiFetch<{ deployment: Deployment }>(`/deployments/${deploymentId}`, { orgId })).deployment
}

// GET /deployments/:id/timeline — {success,data:{state,createdAt,updatedAt,
// failure?,events[]}}. The data payload IS the timeline — no wrapper key.
export function fetchDeploymentTimeline(orgId: string, deploymentId: string): Promise<DeploymentTimeline> {
  return apiFetch<DeploymentTimeline>(`/deployments/${deploymentId}/timeline`, { orgId })
}

export async function createDeployment(orgId: string, payload: Record<string, unknown>): Promise<Deployment> {
  return (await apiFetch<{ deployment: Deployment }>('/deployments', { method: 'POST', orgId, body: JSON.stringify(payload) })).deployment
}

// PATCH {action:'start'} — explicit bring-up: provisioning→loading→ready.
export async function startDeployment(orgId: string, deploymentId: string): Promise<Deployment> {
  return (await apiFetch<{ deployment: Deployment }>(`/deployments/${deploymentId}`, {
    method: 'PATCH',
    orgId,
    body: JSON.stringify({ action: 'start' }),
  })).deployment
}
