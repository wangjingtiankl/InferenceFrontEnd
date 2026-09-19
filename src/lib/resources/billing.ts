// Resource module — billing usage endpoints (/billing). React-free.
// Response shapes come from the generated OpenAPI contract (components['schemas']):
//  - GET /billing/{inference,training,storage}/usage → {usage: MeteredUsage} — the
//    metering aggregate {value, periodStart, periodEnd, aggregation, source,
//    rollupLag}. value is GPU-seconds for inference/training and the CNY charge
//    for storage. `usage` is an OBJECT here, so peelToCanonical keeps the
//    {usage: …} wrapper (it only unwraps collection keys when they are arrays).
//  - POST /billing/training/estimate → {estimate: TrainingCostEstimate} —
//    `estimate` is a singletonAlways key, peeled to the bare estimate object.
import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'
import type { EvalRunCharge, InferenceBillingLinesPage } from '@/types/api'

export type MeteredUsage = components['schemas']['MeteredUsage']
export type TrainingCostEstimate = components['schemas']['TrainingCostEstimate']

/** Peeled shape of GET /billing/{inference,training,storage}/usage. */
export type BillingUsageResponse = { usage: MeteredUsage }

export const billingKeys = {
  /** Dated usage keys: legacy form has the org slot BEFORE the date range — builder form. */
  inference: (from: string, to: string) => (orgId: string | null) => ['billing-inference', orgId, from, to] as unknown[],
  training: (from: string, to: string) => (orgId: string | null) => ['billing-training', orgId, from, to] as unknown[],
  storage: (from: string, to: string) => (orgId: string | null) => ['billing-storage', orgId, from, to] as unknown[],
  /** Dashboard month rollup: discriminator sits before the org slot. */
  inferenceMonth: (label: string) => (orgId: string | null) => ['billing-inference', 'dashboard-month', orgId, label] as unknown[],
  /** Subscription singleton (GET /billing/subscription). */
  subscription: (orgId: string | null) => ['billing-subscription', orgId] as unknown[],
  /** Inference lines first page: filter params sit after the org slot — builder form. */
  inferenceLines: (from: string, to: string, kind: string, deploymentId: string) => (orgId: string | null) =>
    ['billing-inference-lines', orgId, from, to, kind, deploymentId] as unknown[],
  /** Eval charges list (GET /billing/eval/charges). */
  evalCharges: (orgId: string | null) => ['billing-eval-charges', orgId] as unknown[],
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

// GET /billing/inference/lines — per-billed-unit detail. The peeled payload is
// the whole page object {lines, nextCursor, linesAvailableFrom, snapshotTime}:
// `lines` is not a lone array key (three scalar siblings ride alongside), so
// peelToCanonical returns the object intact.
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

// GET /billing/eval/charges — {success,data:{charges:EvalRunCharge[]}}. `charges`
// is a lone array key → peelToCanonical returns EvalRunCharge[] directly.
export function fetchEvalCharges(orgId: string, params?: { limit?: number }): Promise<EvalRunCharge[]> {
  return apiFetch<EvalRunCharge[]>('/billing/eval/charges', { orgId, params })
}

export function fetchTrainingEstimate(
  orgId: string,
  payload: { modelSizeB: number; datasetRows: number; method: string; epochs: number; gpuType: string; gpuCount: number },
): Promise<TrainingCostEstimate> {
  return apiFetch<TrainingCostEstimate>('/billing/training/estimate', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
}

// ── Subscription (Alipay checkout) ─────────────────────────────────────────
// Billing subscription routes are NOT in openapi.yaml — hand-written contract
// (verified against the control-plane billing module). Do not sync these shapes
// from openapi.yaml; they live here by design.

export const ALIPAY_PROVIDER = 'alipay'
export const PRO_MONTHLY_PRICE_ID = 'price_pro_monthly'

/** GET /billing/subscription row. Dates are ISO strings. Null when the org has
 *  no subscription (a 200 with `{ subscription: null }`, never a 404). */
export type Subscription = {
  id: string
  orgId: string
  userId: string
  providerCustomerId: string
  providerSubscriptionId: string
  providerPriceId: string
  plan: string
  status: string
  provider: string
  currentPeriodStart: string
  currentPeriodEnd: string
  createdAt: string
  updatedAt: string
}

/** POST /billing/checkout → 201. `url` is the Alipay cashier redirect
 *  (alipay.trade.page.pay) — navigate with window.location.assign. */
export type CheckoutSession = {
  sessionId: string
  url: string
  customerId: string
}

export async function fetchSubscription(orgId: string): Promise<Subscription | null> {
  const raw = await apiFetch<unknown>('/billing/subscription', { orgId })
  // peelToCanonical unwraps {subscription:{id}} to the bare object (lone-key + id
  // rule) but leaves {subscription:null} intact (null has no id) — normalize both
  // envelope remnants here.
  if (raw === null) return null
  if (typeof raw === 'object' && 'subscription' in raw) {
    return (raw as { subscription: Subscription | null }).subscription
  }
  return raw as Subscription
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

/** Backend cancels via alipay.trade.close — may throw a business error when the
 *  trade is already closed; surface via toast at the call site. */
export async function cancelSubscription(orgId: string, subscriptionId: string): Promise<void> {
  await apiFetch('/billing/cancel', { orgId, method: 'POST', body: JSON.stringify({ subscriptionId }) })
}
