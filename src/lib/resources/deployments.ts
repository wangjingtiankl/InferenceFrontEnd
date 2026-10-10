// Resource module — deployment lifecycle (/deployments). React-free.
// Post-envelope wire shapes: list → { deployments; total } (total = full
// org-scoped count, NOT capped by limit); detail/mutations → { deployment };
// DELETE → { deleted: true } (void for callers).
import { apiFetch } from '@/lib/api'
import type { Deployment, DeploymentTimeline } from '@/types/api'

/** Peeled shape of GET /deployments — the list page as served: rows + org total. */
export type DeploymentListPage = { deployments: Deployment[]; total: number }

/** One published reserved-endpoint package (ADR-0041 Track B): one capability
 *  band over one duration tier, priced for `gpuCount` cards. */
export type ReservedPackage = {
  gpuBand: string
  duration: 'day' | 'week' | 'month' | 'quarter'
  seconds: number
  multiplier: number
  /** All-inclusive price for `gpuCount` cards over the window, CNY cents. */
  priceCents: number
}

/** Peeled shape of GET /deployments/reserved/packages. */
export type ReservedPackagesPage = { gpuCount: number; packages: ReservedPackage[] }

/** Duration tiers in published order — the price list's column order. */
export const RESERVED_PACKAGE_DURATIONS = ['day', 'week', 'month', 'quarter'] as const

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

// GET /deployments/reserved/packages — THE tenant-facing price list (ADR-0041
// Track B). Every row is priced by the backend's purchase path, so a quoted
// package is exactly what buying it debits. `gpuType` narrows the list to one
// card's band (a member card resolves to its band server-side); `gpuCount`
// prices the whole package — never multiply the 1-card figure by the count.
export function fetchReservedPackages(
  orgId: string,
  params?: { gpuType?: string; gpuCount?: number },
): Promise<ReservedPackagesPage> {
  return apiFetch<ReservedPackagesPage>('/deployments/reserved/packages', {
    orgId,
    params: {
      ...(params?.gpuType ? { gpuType: params.gpuType } : {}),
      ...(params?.gpuCount !== undefined ? { gpuCount: params.gpuCount } : {}),
    },
  })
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
