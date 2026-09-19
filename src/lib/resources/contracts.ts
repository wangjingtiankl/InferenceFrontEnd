// Resource module — contract settlement (/orders + /balances). React-free.
// Product-owned `contract-settlement` module routes (ADR-0030 money path:
// contract → order → prepaid balance → drawdown → periodic settlement → 发票).
// Types come from the generated openapi.d.ts (schemas added when the backend
// backfilled docs/openapi.yaml) — do not hand-maintain parallel shapes.
// Post-envelope wire shapes (ok() = {success, data}):
//   ok({orders}) / ok({entries}) → dig the collection key → T[]
//   ok({order}) / ok({payment}) → dig the singleton key → T
//   ok({balance}) — null until the first credit lands (a valid state, NOT a
//   404) → dig .balance → ContractBalance | null.
import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'

export type ContractOrder = components['schemas']['ContractOrder']
export type ContractPayment = components['schemas']['ContractPayment']
export type ContractBalance = components['schemas']['ContractBalance']
export type ContractBalanceEntry = components['schemas']['ContractBalanceEntry']
export type CreateOrderInput = components['schemas']['CreateContractOrderInput']
export type RecordPaymentInput = components['schemas']['RecordContractPaymentInput']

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

/** POST /orders/:orderId/confirm — draft → confirmed; PREPAY orders settle in the
 *  same transaction (response state 'settled'). 409 ORDER_INVALID_STATE on non-draft. */
export async function confirmOrder(orgId: string, orderId: string): Promise<ContractOrder> {
  return (await apiFetch<{ order: ContractOrder }>(`/orders/${orderId}/confirm`, { method: 'POST', orgId })).order
}

/** POST /orders/:orderId/cancel — draft|confirmed → cancelled. 409 on terminal. */
export async function cancelOrder(orgId: string, orderId: string): Promise<ContractOrder> {
  return (await apiFetch<{ order: ContractOrder }>(`/orders/${orderId}/cancel`, { method: 'POST', orgId })).order
}

/** POST /orders/:orderId/payments — records a bank-transfer receipt (the ONLY
 *  credit driver of the pooled balance). Idempotent per (order, reference);
 *  only 'confirmed' orders take receipts; 409 PAYMENT_OVERPAYS_ORDER when the
 *  running total would exceed the contracted amount. */
export async function recordPayment(
  orgId: string,
  orderId: string,
  input: RecordPaymentInput,
): Promise<ContractPayment> {
  return (await apiFetch<{ payment: ContractPayment }>(`/orders/${orderId}/payments`, {
    method: 'POST',
    orgId,
    body: JSON.stringify(input),
  })).payment
}

/** GET /balances — the pooled prepaid balance. {balance:null} until the first
 *  credit lands — a valid state, NOT a 404. */
export async function fetchBalance(orgId: string): Promise<ContractBalance | null> {
  return (await apiFetch<{ balance: ContractBalance | null }>('/balances', { orgId })).balance
}

/** GET /balances/:balanceId/entries — ledger, newest first (credit|debit). */
export async function fetchBalanceEntries(orgId: string, balanceId: string): Promise<ContractBalanceEntry[]> {
  return (await apiFetch<{ entries: ContractBalanceEntry[] }>(`/balances/${balanceId}/entries`, { orgId })).entries
}
