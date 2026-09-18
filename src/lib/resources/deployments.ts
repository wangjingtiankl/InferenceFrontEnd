// Resource module — deployment lifecycle (/deployments). React-free.
// Shapes: list → { deployments }; detail/mutations → { deployment } — the generic
// peeler's 'deployment' singleton (id-guarded) unwraps both, so every fetcher here
// returns the Deployment row directly. DELETE → { deleted: true } (void for callers).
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

export function fetchDeployments(orgId: string, params?: { limit?: number | string }): Promise<Deployment[]> {
  return apiFetch<Deployment[]>('/deployments', { orgId, params: params?.limit !== undefined ? { limit: params.limit } : undefined })
}

// GET /deployments/:id — backend (mock mirrors it) wraps { deployment }; a bare-row
// backend would pass through unchanged. Either way the peeler yields the row.
export function fetchDeployment(orgId: string, deploymentId: string): Promise<Deployment> {
  return apiFetch<Deployment>(`/deployments/${deploymentId}`, { orgId })
}

// GET /deployments/:id/timeline — {success,data:{state,createdAt,updatedAt,
// failure?,events[]}}. Bare object (no id, no singleton key): the generic peeler
// passes it through untouched, so the fetcher returns the whole payload.
export function fetchDeploymentTimeline(orgId: string, deploymentId: string): Promise<DeploymentTimeline> {
  return apiFetch<DeploymentTimeline>(`/deployments/${deploymentId}/timeline`, { orgId })
}

export function createDeployment(orgId: string, payload: Record<string, unknown>): Promise<Deployment> {
  return apiFetch<Deployment>('/deployments', { method: 'POST', orgId, body: JSON.stringify(payload) })
}

// PATCH {action:'start'} — explicit bring-up: provisioning→loading→ready.
export function startDeployment(orgId: string, deploymentId: string): Promise<Deployment> {
  return apiFetch<Deployment>(`/deployments/${deploymentId}`, {
    method: 'PATCH',
    orgId,
    body: JSON.stringify({ action: 'start' }),
  })
}
