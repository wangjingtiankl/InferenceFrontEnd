// Resource module — billing usage endpoints (/billing). React-free.
// Single owner of the billing payload shapes:
//  - GET /billing/{inference,training,storage}/usage → rollup totals object
//    ({usage: {value, …}, count, totalTokens, totalCostCny, …} in the mock; the real
//    backend documents {usage: UsageRecord[]}). getBillingRollup/extractBillingRecords
//    (moved here from lib/billing.ts) are the ONLY consumers that sniff those shapes.
//  - POST /billing/training/estimate → flat estimate totals {estimatedCostCny, cost, …}.
// lib/billing.ts keeps pure formatting/series math and imports the record extraction.
import { apiFetch } from '@/lib/api'
import type { EvalRunCharge, InferenceBillingLinesPage } from '@/types/api'

export type RawUsageRecord = {
  periodStart?: string
  periodEnd?: string
  qty?: number
  costCny?: number
  cost?: number
  totalCost?: number
  totalCostCny?: number
  tokens?: number
  totalTokens?: number
  count?: number
}

/**
 * Shared billing rollup — moved from lib/billing.ts (the single source of truth for
 * rollup semantics). Input is already peeled (no { data: { usage } } nesting).
 * Handles only single-level shapes.
 */
export function getBillingRollup(data: unknown): { records?: number; tokens?: number; cost?: number } | null {
  if (data == null) return null
  // Peeled array case (real backend {usage: UsageRecord[]} peels to the records array)
  if (Array.isArray(data)) {
    return data.length > 0 ? { records: data.length } : null
  }
  if (typeof data !== 'object') return null
  const obj = data as Record<string, unknown>
  // Peeled: obj is { usage: [], items: [], data: [], ... } or flat totals. No double-nested data.data.
  let records: number | undefined
  if (Array.isArray(obj.usage)) records = (obj.usage as unknown[]).length
  else if (Array.isArray(obj.items)) records = (obj.items as unknown[]).length
  else if (Array.isArray(obj.records)) records = (obj.records as unknown[]).length
  else if (Array.isArray(obj.data)) records = (obj.data as unknown[]).length
  else if (typeof obj.count === 'number') records = obj.count as number
  let tokens: number | undefined
  if (typeof obj.totalTokens === 'number') tokens = obj.totalTokens as number
  else if (typeof obj.tokens === 'number') tokens = obj.tokens as number
  let cost: number | undefined
  if (typeof obj.totalCostCny === 'number') cost = obj.totalCostCny as number
  else if (typeof obj.totalCost === 'number') cost = obj.totalCost as number
  else if (typeof obj.cost === 'number') cost = obj.cost as number
  else if (typeof obj.totalCostCNY === 'number') cost = obj.totalCostCNY as number
  if (records == null && tokens == null && cost == null) return null
  return { records, tokens, cost }
}

/**
 * Extracts hourly rollup records from peeled billing payloads.
 * Peeled shapes: UsageRecord[] | { usage: UsageRecord[] } | { items: [] } | { data: [] } (single-level).
 * No envelope double-nest handling — transport already peeled outer { data }.
 */
export function extractBillingRecords(raw: unknown): RawUsageRecord[] {
  if (raw == null) return []
  if (Array.isArray(raw)) return raw as RawUsageRecord[]
  if (typeof raw !== 'object') return []
  const obj = raw as Record<string, unknown>
  if (Array.isArray(obj.usage)) return obj.usage as RawUsageRecord[]
  if (Array.isArray(obj.items)) return obj.items as RawUsageRecord[]
  if (Array.isArray(obj.records)) return obj.records as RawUsageRecord[]
  if (Array.isArray(obj.data)) {
    const arr = obj.data as unknown[]
    // Only return if array contains record-like objects or is empty (empty is valid)
    if (arr.length === 0) return arr as RawUsageRecord[]
    const looksLikeRecord = arr.some(
      (x) => x && typeof x === 'object' && ('periodStart' in (x as Record<string, unknown>) || 'costCny' in (x as Record<string, unknown>) || 'qty' in (x as Record<string, unknown>)),
    )
    if (looksLikeRecord) return arr as RawUsageRecord[]
    return []
  }
  return []
}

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
export function fetchInferenceUsage(orgId: string, startDate: string, endDate: string): Promise<unknown> {
  return apiFetch<unknown>('/billing/inference/usage', { orgId, params: { startDate, endDate } })
}

export function fetchTrainingUsage(orgId: string, startDate: string, endDate: string): Promise<unknown> {
  return apiFetch<unknown>('/billing/training/usage', { orgId, params: { startDate, endDate } })
}

export function fetchStorageUsage(orgId: string, startDate: string, endDate: string): Promise<unknown> {
  return apiFetch<unknown>('/billing/storage/usage', { orgId, params: { startDate, endDate } })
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
): Promise<unknown> {
  return apiFetch<unknown>('/billing/training/estimate', {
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
