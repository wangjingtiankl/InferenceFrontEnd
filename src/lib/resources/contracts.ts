// Resource module — contract settlement (/orders + /balances). React-free.
// Product-owned `contract-settlement` module routes (ADR-0030 money path:
// contract → order → prepaid balance → drawdown → periodic settlement → 发票).
// Types come from the generated openapi.d.ts (schemas added when the backend
// backfilled docs/openapi.yaml) — do not hand-maintain parallel shapes.
// Post-envelope wire shapes (ok() = {success, data}):
//   ok({orders}) / ok({entries}) → dig the collection key → T[]
//   ok({order}) → dig the singleton key → T
//   ok({balance, grantCents}) → dig the pair — the balance row is null until
//   the first credit lands (a valid state, NOT a 404) and the grant remainder
//   rides beside it as its OWN figure (ADR-0037), so the answer object is
//   never collapsed; the row inside it carries the null.
import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'

export type ContractOrder = components['schemas']['ContractOrder']
export type ContractBalance = components['schemas']['ContractBalance']
export type ContractBalanceEntry = components['schemas']['ContractBalanceEntry']
export type CreateOrderInput = components['schemas']['CreateContractOrderInput']
export type CheckoutSession = components['schemas']['CheckoutSession']

/**
 * Credit-side classification (dogfood #6 — a promo grant must not render as a
 * paid top-up). Additive wire field the mock already carries; the backend's
 * openapi.yaml has not backfilled it yet, so it hangs off the generated schema
 * as an intersection instead of a hand edit. Rows without `kind` fall back to
 * the plain credit label.
 */
export type ContractBalanceEntryKind = 'topup' | 'order-payment' | 'grant'
export type ContractBalanceEntryView = ContractBalanceEntry & { kind?: ContractBalanceEntryKind }

/**
 * The wire WRAPPERS — the post-envelope layer each answer is wrapped in.
 * Declared here (not inline at the call site) so the wire contract can be
 * checked against the backend's openapi.yaml: a renamed wrapper key breaks
 * the build instead of reaching the screen as an undefined read. See
 * src/types/wire-contract.ts.
 */
export type OrdersWire = { orders: ContractOrder[] }
export type OrderWire = { order: ContractOrder }
export type OrderCheckoutWire = { checkout: CheckoutSession }
/**
 * GET /balances — the paid row and the GRANT remainder are two facts of ONE
 * answer (the wallet face renders both, and a grant may land before any
 * top-up, so the answer must survive a null row with its grant intact —
 * collapsing the answer to null would drop a real figure).
 * `grantCents` (ADR-0037) is the drawable platform GRANT remainder: a separate
 * ledger from the paid balance, always drawn first, expiring if unused — so it
 * is surfaced as its own figure and never added into `balance.balanceCents`.
 * The wire's legacy `receivableCents`/`overdue` fields are retired debt
 * concepts (ADR-0036: balance is the spending cap) and are NOT peeled — no
 * UI may be built on them (frontend-contract §8.1).
 * The wire carries no grant expiry date — the UI must not invent one. */
export type BalanceWire = { balance: ContractBalance | null; grantCents?: number }
export type BalanceEntriesWire = { entries: ContractBalanceEntryView[] }

// Key contract: [domain, orgId, leaf, ...params] — see OrgQueryKey in @/lib/queries.
// Entries nest under 'balance' so the `balance` prefix refreshes the ledger too.
export const contractsKeys = {
  all: (orgId: string | null) => ['contracts', orgId] as const,
  orders: (orgId: string | null) => ['contracts', orgId, 'orders'] as const,
  balance: (orgId: string | null) => ['contracts', orgId, 'balance'] as const,
  entries: (balanceId: string) => (orgId: string | null) => ['contracts', orgId, 'balance', balanceId, 'entries'] as const,
}

/** GET /orders — the org's orders, newest first. */
export async function fetchOrders(orgId: string): Promise<ContractOrder[]> {
  return (await apiFetch<OrdersWire>('/orders', { orgId })).orders
}

/** POST /orders — records a negotiated contract as a draft order. */
export async function createOrder(orgId: string, input: CreateOrderInput): Promise<ContractOrder> {
  return (await apiFetch<OrderWire>('/orders', { method: 'POST', orgId, body: JSON.stringify(input) })).order
}

/** POST /orders/:orderId/cancel — draft|confirmed → cancelled. 409 on terminal. */
export async function cancelOrder(orgId: string, orderId: string): Promise<ContractOrder> {
  return (await apiFetch<OrderWire>(`/orders/${orderId}/cancel`, { method: 'POST', orgId })).order
}

/** POST /billing/order-checkout — Alipay cashier session for a PREPAY draft
 *  order (gh #199 slice 1, decision C): the studio pays its own order through
 *  the same cashier the wallet top-up uses and the reconcile sweep settles
 *  the ORDER when the trade confirms. The amount is the order's contracted
 *  amount — server-derived, never client-supplied. TERMS orders (operator
 *  settlement path) answer 400 ORDER_CHECKOUT_UNSUPPORTED; non-draft 409.
 *  The caller must pass the returned url through safeCheckoutTarget before
 *  navigating (same rule as wallet topup). */
export async function createOrderCheckout(
  orgId: string,
  input: { orderId: string; successUrl: string; cancelUrl: string },
): Promise<CheckoutSession> {
  return (await apiFetch<OrderCheckoutWire>('/billing/order-checkout', {
    method: 'POST',
    orgId,
    body: JSON.stringify(input),
  })).checkout
}

/** GET /balances — the pooled prepaid balance with the grant remainder beside
 *  it (the wallet's funding figures). {balance:null} until the first credit
 *  lands — a valid state, NOT a 404 — and `grantCents` defaults to 0 when the
 *  wire omits it, never a missing-field read. The row nulls, the answer does
 *  not: a no-row answer still carries the grant (see BalanceWire). */
export async function fetchBalance(orgId: string): Promise<{ balance: ContractBalance | null; grantCents: number }> {
  const res = await apiFetch<BalanceWire>('/balances', { orgId })
  return { balance: res.balance, grantCents: res.grantCents ?? 0 }
}

/** GET /balances/:balanceId/entries — ledger, newest first (credit|debit;
 *  credits may carry a `kind` classification, see ContractBalanceEntryView). */
export async function fetchBalanceEntries(orgId: string, balanceId: string): Promise<ContractBalanceEntryView[]> {
  return (await apiFetch<BalanceEntriesWire>(`/balances/${balanceId}/entries`, { orgId })).entries
}
