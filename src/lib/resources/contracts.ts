// Resource module — contract settlement (/orders + /balances). React-free.
// Product-owned `contract-settlement` module routes (ADR-0030 money path:
// contract → order → prepaid balance → drawdown → periodic settlement → 发票).
// Types come from the generated openapi.d.ts (schemas added when the backend
// backfilled docs/openapi.yaml) — do not hand-maintain parallel shapes.
// Envelope peeling (ok() = {success, data}):
//   ok({orders}) / ok({entries}) → lone-array rule → T[]
//   ok({order}) / ok({payment}) → keyed singleton / lone-key-with-id → T
//   ok({balance}) → lone-key-with-id → ContractBalance, BUT
//   ok({balance:null}) → the peeler cannot peel a null → returns {balance:null}
//   verbatim, so fetchBalance carries the one endpoint-specific unwrap.
import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'

export type ContractOrder = components['schemas']['ContractOrder']
export type ContractPayment = components['schemas']['ContractPayment']
export type ContractBalance = components['schemas']['ContractBalance']
export type ContractBalanceEntry = components['schemas']['ContractBalanceEntry']
export type CreateOrderInput = components['schemas']['CreateContractOrderInput']
export type RecordPaymentInput = components['schemas']['RecordContractPaymentInput']

export const contractsKeys = {
  orders: ['contract-orders'] as unknown[],
  order: (orderId: string) => ['contract-order', orderId] as unknown[],
  balance: ['contract-balance'] as unknown[],
  entries: (balanceId: string) => ['contract-balance-entries', balanceId] as unknown[],
}

/** GET /orders — the org's orders, newest first. */
export async function fetchOrders(orgId: string): Promise<ContractOrder[]> {
  return apiFetch<ContractOrder[]>('/orders', { orgId })
}

/** GET /orders/:orderId — cross-org is 404 ORDER_NOT_FOUND (no existence leak). */
export async function fetchOrder(orgId: string, orderId: string): Promise<ContractOrder> {
  return apiFetch<ContractOrder>(`/orders/${orderId}`, { orgId })
}

/** POST /orders — records a negotiated contract as a draft order. */
export async function createOrder(orgId: string, input: CreateOrderInput): Promise<ContractOrder> {
  return apiFetch<ContractOrder>('/orders', { method: 'POST', orgId, body: JSON.stringify(input) })
}

/** POST /orders/:orderId/confirm — draft → confirmed; PREPAY orders settle in the
 *  same transaction (response state 'settled'). 409 ORDER_INVALID_STATE on non-draft. */
export async function confirmOrder(orgId: string, orderId: string): Promise<ContractOrder> {
  return apiFetch<ContractOrder>(`/orders/${orderId}/confirm`, { method: 'POST', orgId })
}

/** POST /orders/:orderId/cancel — draft|confirmed → cancelled. 409 on terminal. */
export async function cancelOrder(orgId: string, orderId: string): Promise<ContractOrder> {
  return apiFetch<ContractOrder>(`/orders/${orderId}/cancel`, { method: 'POST', orgId })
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
  return apiFetch<ContractPayment>(`/orders/${orderId}/payments`, {
    method: 'POST',
    orgId,
    body: JSON.stringify(input),
  })
}

/** GET /balances — the pooled prepaid balance. {balance:null} until the first
 *  credit lands — a valid state, NOT a 404. The canonical peeler returns the
 *  {balance:null} envelope verbatim (cannot peel null), so unwrap here. */
export async function fetchBalance(orgId: string): Promise<ContractBalance | null> {
  const payload = await apiFetch<ContractBalance | { balance: ContractBalance | null }>('/balances', { orgId })
  if (payload !== null && typeof payload === 'object' && 'balance' in payload) return payload.balance ?? null
  return payload as ContractBalance | null
}

/** GET /balances/:balanceId/entries — ledger, newest first (credit|debit). */
export async function fetchBalanceEntries(orgId: string, balanceId: string): Promise<ContractBalanceEntry[]> {
  return apiFetch<ContractBalanceEntry[]>(`/balances/${balanceId}/entries`, { orgId })
}
