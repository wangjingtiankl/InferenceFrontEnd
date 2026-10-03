// Resource module — contract settlement (/orders + /balances). React-free.
// Product-owned `contract-settlement` module routes (ADR-0030 money path:
// contract → order → prepaid balance → drawdown → periodic settlement → 发票).
// Types come from the generated openapi.d.ts (schemas added when the backend
// backfilled docs/openapi.yaml) — do not hand-maintain parallel shapes.
// Post-envelope wire shapes (ok() = {success, data}):
//   ok({orders}) / ok({entries}) → dig the collection key → T[]
//   ok({order}) → dig the singleton key → T
//   ok({balance}) — null until the first credit lands (a valid state, NOT a
//   404) → dig .balance → ContractBalance | null.
import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'

export type ContractOrder = components['schemas']['ContractOrder']
export type ContractBalance = components['schemas']['ContractBalance']
export type ContractBalanceEntry = components['schemas']['ContractBalanceEntry']
export type CreateOrderInput = components['schemas']['CreateContractOrderInput']

/**
 * Credit-side classification (dogfood #6 — a promo grant must not render as a
 * paid top-up). Additive wire field the mock already carries; the backend's
 * openapi.yaml has not backfilled it yet, so it hangs off the generated schema
 * as an intersection instead of a hand edit. Rows without `kind` fall back to
 * the plain credit label.
 */
export type ContractBalanceEntryKind = 'topup' | 'order-payment' | 'grant'
export type ContractBalanceEntryView = ContractBalanceEntry & { kind?: ContractBalanceEntryKind }

// Key contract: [domain, orgId, leaf, ...params] — see OrgQueryKey in @/lib/queries.
// Entries nest under 'balance' so the `balance` prefix refreshes the ledger too.
export const contractsKeys = {
  all: (orgId: string | null) => ['contracts', orgId] as const,
  orders: (orgId: string | null) => ['contracts', orgId, 'orders'] as const,
  order: (orderId: string) => (orgId: string | null) => ['contracts', orgId, 'order', orderId] as const,
  balance: (orgId: string | null) => ['contracts', orgId, 'balance'] as const,
  entries: (balanceId: string) => (orgId: string | null) => ['contracts', orgId, 'balance', balanceId, 'entries'] as const,
}

/** GET /orders — the org's orders, newest first. */
export async function fetchOrders(orgId: string): Promise<ContractOrder[]> {
  return (await apiFetch<{ orders: ContractOrder[] }>('/orders', { orgId })).orders
}

/** GET /orders/:orderId — cross-org is 404 ORDER_NOT_FOUND (no existence leak). */
export async function fetchOrder(orgId: string, orderId: string): Promise<ContractOrder> {
  return (await apiFetch<{ order: ContractOrder }>(`/orders/${orderId}`, { orgId })).order
}

/** POST /orders — records a negotiated contract as a draft order. */
export async function createOrder(orgId: string, input: CreateOrderInput): Promise<ContractOrder> {
  return (await apiFetch<{ order: ContractOrder }>('/orders', { method: 'POST', orgId, body: JSON.stringify(input) })).order
}

/** POST /orders/:orderId/cancel — draft|confirmed → cancelled. 409 on terminal. */
export async function cancelOrder(orgId: string, orderId: string): Promise<ContractOrder> {
  return (await apiFetch<{ order: ContractOrder }>(`/orders/${orderId}/cancel`, { method: 'POST', orgId })).order
}

/** GET /balances — the pooled prepaid balance. {balance:null} until the first
 *  credit lands — a valid state, NOT a 404. */
export async function fetchBalance(orgId: string): Promise<ContractBalance | null> {
  return (await apiFetch<{ balance: ContractBalance | null }>('/balances', { orgId })).balance
}

/** GET /balances/:balanceId/entries — ledger, newest first (credit|debit;
 *  credits may carry a `kind` classification, see ContractBalanceEntryView). */
export async function fetchBalanceEntries(orgId: string, balanceId: string): Promise<ContractBalanceEntryView[]> {
  return (await apiFetch<{ entries: ContractBalanceEntryView[] }>(`/balances/${balanceId}/entries`, { orgId })).entries
}
