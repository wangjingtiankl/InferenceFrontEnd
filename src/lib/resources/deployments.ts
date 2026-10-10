// Resource module — deployment lifecycle (/deployments). React-free.
// Post-envelope wire shapes: list → { deployments; total } (total = full
// org-scoped count, NOT capped by limit); detail/mutations → { deployment };
// DELETE → { deleted: true } (void for callers).
import { apiFetch } from '@/lib/api'
import type { Deployment, DeploymentTimeline } from '@/types/api'

/** Peeled shape of GET /deployments — the list page as served: rows + org total. */
export type DeploymentListPage = { deployments: Deployment[]; total: number }

// Key contract: [domain, orgId, leaf, ...params] — see OrgQueryKey in @/lib/queries.
export const deploymentsKeys = {
  all: (orgId: string | null) => ['deployments', orgId] as const,
  list: (orgId: string | null) => ['deployments', orgId, 'list'] as const,
  meteredEligibility: (orgId: string | null) => ['deployments', orgId, 'metered-eligibility'] as const,
  // Published package list — keyed by the request shape so a card/count change
  // is its own cache entry (curried like `detail`).
  reservedPackages: (params: { gpuType?: string; gpuCount?: number }) => (orgId: string | null) =>
    ['deployments', orgId, 'reserved-packages', params.gpuType ?? 'all', params.gpuCount ?? 1] as const,
  recent: (orgId: string | null) => ['deployments', orgId, 'recent'] as const,
  palette: (orgId: string | null) => ['deployments', orgId, 'palette'] as const,
  detail: (deploymentId: string) => (orgId: string | null) => ['deployments', orgId, 'detail', deploymentId] as const,
  timeline: (deploymentId: string) => (orgId: string | null) => ['deployments', orgId, 'timeline', deploymentId] as const,
  serverlessPanel: (deploymentId: string | null) => (orgId: string | null) =>
    ['deployments', orgId, 'serverless', deploymentId] as const,
}

export function fetchDeployments(orgId: string, params?: { limit?: number | string }): Promise<DeploymentListPage> {
  return apiFetch<DeploymentListPage>('/deployments', { orgId, params: params?.limit !== undefined ? { limit: params.limit } : undefined })
}

// GET /deployments/metered-eligibility — the ADR-0041 UI affordance for the
// operator-roster gate: metered creates answer 403
// deployment-lifecycle.OPERATOR_ONLY at POST time; this read lets consoles
// hide the option instead of discovering it at submit.
export async function fetchMeteredEligibility(orgId: string): Promise<boolean> {
  return (await apiFetch<{ meteredCreateAllowed: boolean }>('/deployments/metered-eligibility', { orgId }))
    .meteredCreateAllowed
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
