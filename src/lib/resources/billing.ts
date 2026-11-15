// Resource module — billing usage endpoints (/billing). React-free.
// Post-envelope shapes come from the generated OpenAPI contract (components['schemas']):
//  - GET /billing/storage/usage → {usage: MeteredUsage} — the metering
//    aggregate {value, periodStart, periodEnd, aggregation, source, rollupLag}.
//    value is the settled CNY charge. The {usage: …} object IS
//    BillingUsageResponse — no dig.
//    This is the ONLY usage aggregate the console reads. The inference and
//    training aggregates publish MONEY plus the customer's own count
//    (ADR-0060 — the metered card-seconds stay on the platform's meter and
//    never cross the customer face), and the console reads their lines
//    instead, from GET /billing/inference/lines.
//  - POST /billing/training/estimate → {estimate: TrainingCostEstimate} —
//    keyed wrapper, dug explicitly (bare estimate tolerated).
import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'
import type { EvalRunCharge, InferenceBillingLinesPage } from '@/types/api'
// The money-path checkout type is owned by the contract-settlement module —
// this one only projects it. GET /balances (the pooled balance the wallet
// face reads) is owned there too, entries ledger included; only the top-up
// checkout, a /billing route, lives here.
import type { CheckoutSession } from '@/lib/resources/contracts'

export type MeteredUsage = components['schemas']['MeteredUsage']
export type TrainingCostEstimate = components['schemas']['TrainingCostEstimate']

/** Peeled shape of GET /billing/storage/usage — the only usage aggregate the
 *  console reads. */
export type BillingUsageResponse = { usage: MeteredUsage }

/**
 * The wire WRAPPERS — the post-envelope layer each answer is wrapped in.
 * Declared here (not inline at the call site) so the wire contract can be
 * checked against the backend's openapi.yaml: a renamed wrapper key breaks
 * the build instead of reaching the screen as an undefined read. See
 * src/types/wire-contract.ts.
 */
export type EvalChargesWire = { charges: EvalRunCharge[] }
export type WalletTopupWire = { checkout: CheckoutSession }

// Key contract: [domain, orgId, leaf, ...params] — see OrgQueryKey in @/lib/queries.
export const billingKeys = {
  all: (orgId: string | null) => ['billing', orgId] as const,
  storage: (from: string, to: string) => (orgId: string | null) => ['billing', orgId, 'storage', from, to] as const,
  /** Inference lines first page: filter params follow the leaf. */
  inferenceLines: (from: string, to: string, kind: string, deploymentId: string) => (orgId: string | null) =>
    ['billing', orgId, 'inference-lines', from, to, kind, deploymentId] as const,
  /** Eval charges list (GET /billing/eval/charges). */
  evalCharges: (orgId: string | null) => ['billing', orgId, 'eval-charges'] as const,
}

/** Date-only (YYYY-MM-DD) page inputs → ISO usage window (Billing's committed range). */
export function usageWindow(from: string, to: string): { startDate: string; endDate: string } {
  return {
    startDate: new Date(from + 'T00:00:00Z').toISOString(),
    endDate: new Date(to + 'T23:59:59.999Z').toISOString(),
  }
}

/** The storage usage fetcher takes verbatim ISO start/end (Billing converts its
 *  date-only range via usageWindow first). */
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
  return (await apiFetch<EvalChargesWire>('/billing/eval/charges', { orgId, params })).charges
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
// POST /billing/topup. The balance itself is read through resources/contracts
// (GET /balances + its entries ledger) — one owner for the whole answer.

/** POST /billing/topup → 201 {checkout: {sessionId, url, customerId}}. `url` is
 *  the Alipay cashier redirect — navigate with window.location.assign; the
 *  confirmed trade credits the org's pooled balance (GET /balances).
 *  Amount bounds enforced server-side (¥10..¥50,000). */
export function createWalletTopup(
  orgId: string,
  input: { amountCents: number; successUrl: string; cancelUrl: string },
): Promise<{ checkout: CheckoutSession }> {
  return apiFetch<WalletTopupWire>('/billing/topup', {
    method: 'POST',
    orgId,
    body: JSON.stringify(input),
  })
}
