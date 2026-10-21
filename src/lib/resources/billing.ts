// Resource module — billing usage endpoints (/billing). React-free.
// Post-envelope shapes come from the generated OpenAPI contract (components['schemas']):
//  - GET /billing/{inference,training,storage}/usage → {usage: MeteredUsage} — the
//    metering aggregate {value, periodStart, periodEnd, aggregation, source,
//    rollupLag}. value is GPU-seconds for inference/training and the CNY charge
//    for storage. The {usage: …} object IS BillingUsageResponse — no dig.
//  - POST /billing/training/estimate → {estimate: TrainingCostEstimate} —
//    keyed wrapper, dug explicitly (bare estimate tolerated).
import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'
import type { EvalRunCharge, InferenceBillingLinesPage } from '@/types/api'

export type MeteredUsage = components['schemas']['MeteredUsage']
export type TrainingCostEstimate = components['schemas']['TrainingCostEstimate']

/** Peeled shape of GET /billing/{inference,training,storage}/usage. */
export type BillingUsageResponse = { usage: MeteredUsage }

// Key contract: [domain, orgId, leaf, ...params] — see OrgQueryKey in @/lib/queries.
export const billingKeys = {
  all: (orgId: string | null) => ['billing', orgId] as const,
  inference: (from: string, to: string) => (orgId: string | null) => ['billing', orgId, 'inference', from, to] as const,
  training: (from: string, to: string) => (orgId: string | null) => ['billing', orgId, 'training', from, to] as const,
  storage: (from: string, to: string) => (orgId: string | null) => ['billing', orgId, 'storage', from, to] as const,
  /** Dashboard month rollup. */
  inferenceMonth: (label: string) => (orgId: string | null) => ['billing', orgId, 'inference-month', label] as const,
  /** Inference lines first page: filter params follow the leaf. */
  inferenceLines: (from: string, to: string, kind: string, deploymentId: string) => (orgId: string | null) =>
    ['billing', orgId, 'inference-lines', from, to, kind, deploymentId] as const,
  /** Eval charges list (GET /billing/eval/charges). */
  evalCharges: (orgId: string | null) => ['billing', orgId, 'eval-charges'] as const,
  /** Pooled prepaid wallet balance (GET /balances). */
  wallet: (orgId: string | null) => ['billing', orgId, 'wallet'] as const,
}

/** Date-only (YYYY-MM-DD) page inputs → ISO usage window (Billing's committed range). */
export function usageWindow(from: string, to: string): { startDate: string; endDate: string } {
  return {
    startDate: new Date(from + 'T00:00:00Z').toISOString(),
    endDate: new Date(to + 'T23:59:59.999Z').toISOString(),
  }
}

/** All usage fetchers take verbatim ISO start/end (Dashboard passes full timestamps;
 *  Billing converts its date-only range via usageWindow first). */
export function fetchInferenceUsage(orgId: string, startDate: string, endDate: string): Promise<BillingUsageResponse> {
  return apiFetch<BillingUsageResponse>('/billing/inference/usage', { orgId, params: { startDate, endDate } })
}

export function fetchTrainingUsage(orgId: string, startDate: string, endDate: string): Promise<BillingUsageResponse> {
  return apiFetch<BillingUsageResponse>('/billing/training/usage', { orgId, params: { startDate, endDate } })
}

export function fetchStorageUsage(orgId: string, startDate: string, endDate: string): Promise<BillingUsageResponse> {
  return apiFetch<BillingUsageResponse>('/billing/storage/usage', { orgId, params: { startDate, endDate } })
}

// GET /billing/inference/lines — per-billed-unit detail. The data payload is
// the whole page object {lines, nextCursor, linesAvailableFrom, snapshotTime}.
// Keyset walk: page 1 omits cursor+snapshotTime (server captures snapshotTime);
// later pages pass BOTH back so the walk keeps one consistent upper bound.
// The line names NO card (ADR-0052 §billing face): the card stays on the
// billing row as the metering basis, the tenant sees what was metered.
export function fetchInferenceLines(
  orgId: string,
  params: {
    startDate?: string
    endDate?: string
    deploymentId?: string
    kind?: 'request' | 'occupancy_cycle'
    limit?: number
    cursor?: string
    snapshotTime?: string
  },
): Promise<InferenceBillingLinesPage> {
  return apiFetch<InferenceBillingLinesPage>('/billing/inference/lines', { orgId, params })
}

// GET /billing/eval/charges — {success,data:{charges:EvalRunCharge[]}}.
export async function fetchEvalCharges(orgId: string, params?: { limit?: number }): Promise<EvalRunCharge[]> {
  return (await apiFetch<{ charges: EvalRunCharge[] }>('/billing/eval/charges', { orgId, params })).charges
}

// ADR-0052 §the training face: the estimate body names the JOB only — the
// platform derives the machine and prices it.
export async function fetchTrainingEstimate(
  orgId: string,
  payload: { modelSizeB: number; datasetRows: number; method: string; epochs: number },
): Promise<TrainingCostEstimate> {
  const w = await apiFetch<TrainingCostEstimate & { estimate?: TrainingCostEstimate }>('/billing/training/estimate', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
  return w.estimate ?? w
}

// ── Wallet top-up (the only funding instrument, ADR-0036 decision 5) ────────
// The subscription surface (GET /billing/subscription, POST /billing/checkout,
// POST /billing/cancel) is retired in-place on the backend and no longer
// consumed here: a plan carries no price and no rate, and funding a balance is
// POST /billing/topup.

/** POST /billing/topup → 201 {checkout: {sessionId, url, customerId}}. `url` is
 *  the Alipay cashier redirect — navigate with window.location.assign; the
 *  confirmed trade credits the org's pooled balance (GET /balances).
 *  Amount bounds enforced server-side (¥10..¥50,000). */
export type CheckoutSession = components['schemas']['CheckoutSession']

/** Peeled shape of GET /balances — {balance: null} until the first top-up lands.
 *  `grantCents` (ADR-0037) is the drawable platform GRANT remainder: a separate
 *  ledger from the paid balance, always drawn first, expiring if unused — so it
 *  is surfaced as its own figure and never added into `balance.balanceCents`.
 *  The wire's legacy `receivableCents`/`overdue` fields are retired debt
 *  concepts (ADR-0036: balance is the spending cap) and are NOT peeled — no
 *  UI may be built on them (frontend-contract §8.1).
 *  The wire carries no grant expiry date — the UI must not invent one. */
export interface WalletBalance {
  id: string
  orgId: string
  balanceCents: number
  remainderMillicents: number
  state: 'active' | 'expired' | 'breakage'
}

export async function fetchWalletBalance(
  orgId: string,
): Promise<{ balance: WalletBalance | null; grantCents: number }> {
  const res = await apiFetch<{ balance: WalletBalance | null; grantCents?: number }>('/balances', { orgId })
  return { balance: res.balance, grantCents: res.grantCents ?? 0 }
}

export function createWalletTopup(
  orgId: string,
  input: { amountCents: number; successUrl: string; cancelUrl: string },
): Promise<{ checkout: CheckoutSession }> {
  return apiFetch<{ checkout: CheckoutSession }>('/billing/topup', {
    method: 'POST',
    orgId,
    body: JSON.stringify(input),
  })
}

/** POST /billing/order-checkout — PREPAY contract-order payment through the
 *  same Alipay cashier (gh #199 slice 1). Draft PREPAY orders only: a TERMS
 *  order or an out-of-window amount → 400 billing.ORDER_CHECKOUT_UNSUPPORTED,
 *  a non-draft order → 409 ORDER_INVALID_STATE. The trade records order_id and
 *  the reconcile sweep settles the ORDER (confirm + receipt + settle) — it
 *  never touches the wallet balance. */
export function createOrderCheckout(
  orgId: string,
  input: { orderId: string; successUrl: string; cancelUrl: string },
): Promise<{ checkout: CheckoutSession }> {
  return apiFetch<{ checkout: CheckoutSession }>('/billing/order-checkout', {
    method: 'POST',
    orgId,
    body: JSON.stringify(input),
  })
}
