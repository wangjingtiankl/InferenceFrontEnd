// Resource module — Reserved Capacity (/pool/reservations). React-free.
// Product-owned `pool-management` module routes (issue 10, ADR-0029): a paid,
// windowed promise of `nodeCount` nodes of `gpuType`. The purchase charges real
// money via contract-settlement drawdown INSIDE the create call, so
// `idempotencyKey` is required input — the console mints one per purchase
// attempt and the (org, key) UNIQUE index makes a lost-response retry replay
// the same reservation instead of double-charging.
// Tenant wire: `sourceCostCnyPerGpuHour` (upstream cost) is stripped server-side;
// `priceCnyPerGpuHour` is the tenant's own contracted price and stays.
// Post-envelope wire shapes (ok() = {success, data}):
//   ok({reservations}) → dig the collection key → T[]
//   ok({reservation})  → dig the singleton key → T
import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'

export type PoolReservation = components['schemas']['PoolReservation']
export type CreatePoolReservationInput = components['schemas']['CreatePoolReservationInput']

// Key contract: [domain, orgId, leaf, ...params] — see OrgQueryKey in @/lib/queries.
export const reservationKeys = {
  all: (orgId: string | null) => ['reservations', orgId] as const,
  list: (orgId: string | null) => ['reservations', orgId, 'list'] as const,
}

/** GET /pool/reservations — the org's reservations, newest first. */
export async function fetchReservations(orgId: string): Promise<PoolReservation[]> {
  return (await apiFetch<{ reservations: PoolReservation[] }>('/pool/reservations', { orgId })).reservations
}

/** POST /pool/reservations — purchase. 201 on create; an idempotencyKey replay
 *  returns the original row (200-path is the same body shape). 400 on
 *  RESERVATION_INVALID_WINDOW / _GPU_TYPE_UNPRICED / _CAPACITY_UNFILLABLE,
 *  409 RESERVATION_IDEMPOTENCY_CONFLICT when the key was reused for a
 *  different payload. */
export async function createReservation(orgId: string, input: CreatePoolReservationInput): Promise<PoolReservation> {
  return (await apiFetch<{ reservation: PoolReservation }>('/pool/reservations', { method: 'POST', orgId, body: JSON.stringify(input) })).reservation
}

/** DELETE /pool/reservations/:reservationId — active → cancelled (the ONLY
 *  transition; NON-REFUNDABLE — the window was charged in full at purchase).
 *  Cross-org/unknown is 404 RESERVATION_NOT_FOUND, already-cancelled 409
 *  RESERVATION_INVALID_STATE. */
export async function cancelReservation(orgId: string, reservationId: string): Promise<PoolReservation> {
  return (await apiFetch<{ reservation: PoolReservation }>(`/pool/reservations/${reservationId}`, { method: 'DELETE', orgId })).reservation
}
