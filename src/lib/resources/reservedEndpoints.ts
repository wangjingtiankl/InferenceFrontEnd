// Resource module — reserved endpoints (ADR-0041 Track B). React-free.
//
// POST /deployments/reserved purchases a prepaid, always-on dedicated endpoint
// for a duration tier — cold start, upload and storage are all inside the one
// price (no separate line items). POST /deployments/:id/renew extends the paid
// window by another tier. GET /deployments/reserved/packages lists the
// published band × duration prices the purchase path charges (the landing
// page's session-less mirror of that table lives in
// `src/lib/reservedPackages.ts`).
import { apiFetch } from '@/lib/api'
import type { Deployment } from '@/types/api'

/** ADR-0041 duration tiers — the only purchasable reserved windows. */
export type ReservedDuration = 'day' | 'week' | 'month' | 'quarter'

/** Fields Track B adds to the deployment row (prepaid reservations only). */
export type ReservedDeployment = Deployment & {
  billingMode?: 'metered' | 'internal' | 'prepaid'
  keepWarm?: boolean
  reservedUntil?: string | null
}

/** POST /deployments/reserved + /renew share this receipt shape. */
export type ReservedEndpointPurchase = {
  deployment: ReservedDeployment
  paidCents: number
  reservedUntil: string
  duration: ReservedDuration
}

/** One published reserved-endpoint package (ADR-0041 Track B): one capability
 *  band over one duration tier, priced for `gpuCount` cards. */
export type ReservedPackage = {
  gpuBand: string
  duration: ReservedDuration
  seconds: number
  multiplier: number
  /** All-inclusive price for `gpuCount` cards over the window, CNY cents. */
  priceCents: number
}

/** Peeled shape of GET /deployments/reserved/packages. */
export type ReservedPackagesPage = { gpuCount: number; packages: ReservedPackage[] }

/** Duration tiers in published order — the price list's column order. */
export const RESERVED_PACKAGE_DURATIONS = ['day', 'week', 'month', 'quarter'] as const

/** POST /deployments/reserved — prepaid purchase; the wallet is debited
 *  up-front inside the call (insufficient balance → error surfaces, no row).
 *  The idempotency key binds the full payload — a double-submit replays to
 *  the same deployment, never double-charges. */
export async function purchaseReservedDeployment(
  orgId: string,
  payload: {
    modelId: string
    versionId: string
    name: string
    plan: Record<string, unknown>
    duration: ReservedDuration
    /** gh #199 — client-project attribution; omit for unattributed. */
    projectId?: string
  },
): Promise<ReservedEndpointPurchase> {
  return apiFetch<ReservedEndpointPurchase>('/deployments/reserved', {
    method: 'POST',
    orgId,
    body: JSON.stringify({ ...payload, idempotencyKey: crypto.randomUUID() }),
  })
}

/** POST /deployments/:deploymentId/renew — extends reservedUntil by `duration`
 *  on top of max(now, current expiry); prepaid rows only. CAS: the caller must
 *  pass the `reservedUntil` it observed — a stale value answers 409 (refetch). */
export async function renewReservedDeployment(
  orgId: string,
  deploymentId: string,
  duration: ReservedDuration,
  expectedReservedUntil: string,
): Promise<ReservedEndpointPurchase> {
  return apiFetch<ReservedEndpointPurchase>(`/deployments/${deploymentId}/renew`, {
    method: 'POST',
    orgId,
    body: JSON.stringify({
      duration,
      expectedReservedUntil,
      idempotencyKey: crypto.randomUUID(),
    }),
  })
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
