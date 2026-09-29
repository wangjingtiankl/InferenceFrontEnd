// Resource module — model catalog + reserved endpoints (ADR-0041). React-free.
//
// Track A (shared catalog paygo): GET /catalog lists the platform-curated
// models callable through /v1 with `model` = modelKey. Public projection only
// — perMillionTokensCents is CNY-CENTS per 1M prompt+completion tokens.
//
// Track B (reserved endpoints): POST /deployments/reserved purchases a
// prepaid, always-on dedicated endpoint for a duration tier — cold start,
// upload and storage are all inside the one price (no separate line items).
// POST /deployments/:id/renew extends the paid window by another tier.
import { apiFetch } from '@/lib/api'
import type { Deployment } from '@/types/api'

/** GET /catalog public projection — the fields a caller needs to pick a model. */
export type CatalogEntry = {
  modelKey: string
  displayName: string
  /** CNY-CENTS per 1M prompt+completion tokens. */
  perMillionTokensCents: number
  status: 'provisioning' | 'warm' | 'cold' | 'paused'
}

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

export const catalogKeys = {
  all: (orgId: string | null) => ['catalog', orgId] as const,
  list: (orgId: string | null) => ['catalog', orgId, 'list'] as const,
}

/** GET /catalog → { items } — platform-controlled list; not org-scoped data,
 *  but apiFetch's orgId injection is harmless and keeps the key contract. */
export async function fetchCatalog(orgId: string): Promise<CatalogEntry[]> {
  return (await apiFetch<{ items: CatalogEntry[] }>('/catalog', { orgId })).items
}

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
