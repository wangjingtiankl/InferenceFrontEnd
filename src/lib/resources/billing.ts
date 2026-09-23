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
  /** Subscription singleton (GET /billing/subscription). */
  subscription: (orgId: string | null) => ['billing', orgId, 'subscription'] as const,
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

export async function fetchTrainingEstimate(
  orgId: string,
  payload: { modelSizeB: number; datasetRows: number; method: string; epochs: number; gpuType: string; gpuCount: number },
): Promise<TrainingCostEstimate> {
  const w = await apiFetch<TrainingCostEstimate & { estimate?: TrainingCostEstimate }>('/billing/training/estimate', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
  return w.estimate ?? w
}

// ── Subscription (Alipay checkout) ─────────────────────────────────────────
// Framework module-billing routes — now in openapi.yaml (Subscription/
// CheckoutSession schemas); types come from the generated contract.

export const ALIPAY_PROVIDER = 'alipay'
// ADR-0028 planMap (backend composition.ts): alipay accepts price_payg_monthly→payg
// and price_committed_monthly→committed; the mock provider accepts price_mock/
// price_mock_committed (dev backends without ALIPAY_*). 'price_pro_monthly' was
// the retired ¥0.01 acceptance id — checkout with it answers 400 billing.INVALID_PRICE.
export const CHECKOUT_PRICE_IDS = {
  payg: { alipay: 'price_payg_monthly', mock: 'price_mock' },
  committed: { alipay: 'price_committed_monthly', mock: 'price_mock_committed' },
} as const
export type CheckoutPlan = keyof typeof CHECKOUT_PRICE_IDS

/** Pick provider+priceId from the capabilities payment slot. Real providers win
 *  over 'mock'; null when no usable provider is registered. */
export function resolveCheckout(paymentProviders: string[], plan: CheckoutPlan): { provider: string; priceId: string } | null {
  const provider = (['alipay', 'mock'] as const).find((p) => paymentProviders.includes(p))
  return provider ? { provider, priceId: CHECKOUT_PRICE_IDS[plan][provider] } : null
}

/** GET /billing/subscription row. Null when the org has no subscription
 *  (a 200 with `{ subscription: null }`, never a 404). */
export type Subscription = components['schemas']['Subscription']

/** POST /billing/checkout → 201. `url` is the Alipay cashier redirect
 *  (alipay.trade.page.pay) — navigate with window.location.assign. */
export type CheckoutSession = components['schemas']['CheckoutSession']

export async function fetchSubscription(orgId: string): Promise<Subscription | null> {
  // Wire: { subscription: Subscription | null } — null until the first checkout.
  return (await apiFetch<{ subscription: Subscription | null }>('/billing/subscription', { orgId })).subscription
}

/** All four fields are required by the backend (z.string().url() for the URLs —
 *  pass absolute origins, e.g. `${window.location.origin}/billing?checkout=success`). */
export function createCheckoutSession(
  orgId: string,
  input: { priceId: string; provider: string; successUrl: string; cancelUrl: string },
): Promise<CheckoutSession> {
  return apiFetch<CheckoutSession>('/billing/checkout', {
    method: 'POST',
    orgId,
    body: JSON.stringify(input),
  })
}

/** Backend cancels via alipay.trade.close — resolves the subscription from
 *  session+org, takes no body. May throw a business error when the trade is
 *  already closed; surface via toast at the call site. */
export async function cancelSubscription(orgId: string): Promise<void> {
  await apiFetch('/billing/cancel', { orgId, method: 'POST' })
}

// ── Wallet top-up (PAYG prepaid usage balance) ─────────────────────────────
// POST /billing/topup → 201 {checkout: {sessionId, url, customerId}} — same
// Alipay cashier redirect as subscription checkout; the confirmed trade
// credits the org's pooled balance (GET /balances) instead of activating a
// plan. Amount bounds enforced server-side (¥10..¥50,000).

/** Peeled shape of GET /balances — null until the first top-up lands. */
export interface WalletBalance {
  id: string
  orgId: string
  balanceCents: number
  remainderMillicents: number
  state: 'active' | 'expired' | 'breakage'
  overdue: boolean
}

export async function fetchWalletBalance(
  orgId: string,
): Promise<{ balance: WalletBalance | null; receivableCents: number }> {
  const res = await apiFetch<{ balance: WalletBalance | null; receivableCents?: number }>('/balances', { orgId })
  return { balance: res.balance, receivableCents: res.receivableCents ?? 0 }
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
