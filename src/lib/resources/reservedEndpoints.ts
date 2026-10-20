// Resource module — reserved endpoints (ADR-0041 Track B, ADR-0052 quote path).
// React-free.
//
// The purchase path is REQUIREMENT IN, PACKAGE OUT (ADR-0052 decision 2): the
// buyer declares 模型 + 速度 + 上下文 + 峰值并发 and receives four all-inclusive
// tier prices. Nothing about the machine crosses this boundary — no card type,
// count, band, TP/PP, VRAM or per-card rate — so no type here has a field for
// one, and adding one would be the regression this module exists to prevent.
//
// The quote answers 200 in BOTH cases: a refusal is a body, not an error. The
// body is a discriminated union on `sellable` — `true` carries the handle, the
// promise (`echo`) and the four tiers; `false` carries the named reasons and
// the counterfactuals that would sell.
import { apiFetch } from '@/lib/api'
import type { Deployment } from '@/types/api'

/** ADR-0041 duration tiers — the only purchasable reserved windows. */
export type ReservedDuration = 'day' | 'week' | 'month' | 'quarter'

/** Fields Track B adds to the deployment row (prepaid reservations only). */
export type ReservedDeployment = Deployment & {
  billingMode?: 'metered' | 'internal' | 'prepaid'
  keepWarm?: boolean
  reservedUntil?: string | null
}

/** POST /deployments/reserved + /renew share this receipt shape. */
export type ReservedEndpointPurchase = {
  deployment: ReservedDeployment
  paidCents: number
  reservedUntil: string
  duration: ReservedDuration
}

/** The four usage numbers a buyer states. The model names its own size bucket
 *  and its own native window; neither is an input — and the served arithmetic
 *  is the platform's choice (ADR-0052 decision 6), never the buyer's. */
export type ReservedDeclarationInput = {
  modelId: string
  versionId: string
  /** Tokens per second promised to ONE stream. */
  speedTps: number
  /** Context window the endpoint must serve. */
  contextLength: number
  /** Peak simultaneous streams. */
  peakConcurrency: number
}

/** A tier's buyability. `warmup_required` is a fact, not an estimate: a
 *  private version's first activation cannot cold-start inside 24h, so the day
 *  tier is offered but marked (ADR-0041 / decision 11). */
export type ReservedTierAvailability = 'available' | 'warmup_required' | 'unavailable'

/** One purchasable window: its all-inclusive price (CNY cents) and whether it
 *  can be bought right now. */
export type ReservedTier = {
  duration: ReservedDuration
  priceCents: number
  availability: ReservedTierAvailability
}

/** The LADDER-NORMALIZED numbers the platform priced — a declared 100 tok/s is
 *  sold as the 128 rung. The panel shows these, not the raw input: what is
 *  displayed is what is promised. */
export type ReservedEcho = ReservedDeclarationInput

/** The refusal vocabulary — exactly these two codes (ADR-0052 decision 10).
 *  Every code names a counterfactual the panel can offer; an unknown code
 *  falls back to the generic message rather than a raw token. */
export type ReservedRefusalCode = 'no_measurement' | 'over_limit'

/** One named reason a declaration is not sellable. */
export type ReservedRefusal = {
  code: ReservedRefusalCode
  detail: string
}

/** What a refused declaration could become instead. `params` is a COMPLETE
 *  re-sendable declaration — adopting one replaces the whole declaration and
 *  re-quotes; it is never a client-side transform of the current input. */
export type ReservedAlternativeKind = 'lower_speed' | 'lower_context' | 'other_version'

export type ReservedAlternative = {
  kind: ReservedAlternativeKind
  params: ReservedDeclarationInput
}

/** A quote the platform will sell: the handle, the promise, the four tiers. */
export type ReservedSellableQuote = {
  sellable: true
  handle: string
  expiresAt: string
  echo: ReservedEcho
  tiers: ReservedTier[]
  warnings: string[]
}

/** A quote the platform will not sell: the named reasons plus the
 *  counterfactuals that would sell. */
export type ReservedUnsellableQuote = {
  sellable: false
  reasons: ReservedRefusal[]
  alternatives: ReservedAlternative[]
}

/**
 * A REFUSAL PACKET — the named reasons plus the counterfactuals that would
 * sell.
 *
 * The quote's refusal and the EMPTY MENU's refusal are the same packet
 * (ADR-0052 §#60): the platform renders both, so the console draws them the
 * same way and never composes a refusal of its own.
 */
export type ReservedRefusalPacket = {
  reasons: ReservedRefusal[]
  alternatives: ReservedAlternative[]
}

/** POST /deployments/reserved/quote — always 200, discriminated on `sellable`. */
export type ReservedQuote = ReservedSellableQuote | ReservedUnsellableQuote

/** The concurrency rungs reachable at one (speed, context) pair. */
export type ReservedMenuContext = {
  /** The context rung, in tokens. */
  contextLength: number
  /** Reachable peak-concurrency rungs, ascending. */
  peakConcurrency: number[]
}

/** One reachable speed and the contexts it reaches. */
export type ReservedMenuSpeed = {
  /** Speed rung, in tokens/s. */
  speedTps: number
  /** Reachable context rungs at this speed, ascending. */
  contexts: ReservedMenuContext[]
}

/**
 * GET /deployments/reserved/options — the MENU: what the platform can
 * actually back for one model version (ADR-0052 §#51).
 *
 * The menu is computed by the SAME inverse the quote runs, so a rung it
 * offers is a rung the quote can price — the console may offer it directly.
 * It carries no price and no machine: the menu says what can be backed, the
 * quote says what it costs. `sellable: false` is 暂不可售 — an empty menu, not
 * an error.
 *
 * An EMPTY menu carries the REFUSAL PACKET (ADR-0052 §#60): the named reasons
 * and the counterfactuals that would sell, rendered by the platform so the
 * console never has to invent one. There is nothing to quote at an empty
 * menu — the buyer never chose a rung — so the packet IS the answer.
 */
export type ReservedMenu = {
  sellable: boolean
  speeds: ReservedMenuSpeed[]
  /** The named reasons — present only when the menu is empty. */
  reasons?: ReservedRefusal[]
  /** The counterfactuals that would sell — present only when the menu is empty. */
  alternatives?: ReservedAlternative[]
}

/** GET /deployments/:id/reserved-price — the tier table of a bought endpoint. */
export type ReservedPriceTable = {
  tiers: ReservedTier[]
}

/** One published reserved-endpoint package (ADR-0041 Track B): one capability
 *  band over one duration tier, priced for `gpuCount` cards.
 *
 *  SCOPE (#41, #47 §五, map Out of scope): this list backs the BILLING tenant
 *  price table, whose band rows this round does not own. The DEPLOY path never
 *  calls it — the wizard's price surface is the quote. */
export type ReservedPackage = {
  gpuBand: string
  duration: ReservedDuration
  seconds: number
  multiplier: number
  /** All-inclusive price for `gpuCount` cards over the window, CNY cents. */
  priceCents: number
}

/** Peeled shape of GET /deployments/reserved/packages. */
export type ReservedPackagesPage = { gpuCount: number; packages: ReservedPackage[] }

/** Duration tiers in published order — the price list's column order. */
export const RESERVED_PACKAGE_DURATIONS = ['day', 'week', 'month', 'quarter'] as const

/** POST /deployments/reserved/quote — declare usage, get the four tiers.
 *
 *  The request carries no machine field: the platform picks the card, the
 *  topology and the replica count, and answers with an opaque handle plus the
 *  tiers it will sell. A refusal is a 200 with `sellable: false` — the named
 *  reasons and the counterfactuals live in the body, not in an error. */
export function quoteReservedEndpoint(
  orgId: string,
  input: ReservedDeclarationInput,
): Promise<ReservedQuote> {
  return apiFetch<ReservedQuote>('/deployments/reserved/quote', {
    method: 'POST',
    orgId,
    body: JSON.stringify(input),
  })
}

/** GET /deployments/reserved/options — the menu for one model version.
 *
 *  The read is org-scoped and the version must belong to the org (another
 *  org's version is a 404). The ladder is never stored server-side: the
 *  console refetches when the model version changes, and the platform
 *  recomputes it from the current evidence. */
export function fetchReservedOptions(
  orgId: string,
  input: { modelId: string; versionId: string },
): Promise<ReservedMenu> {
  return apiFetch<ReservedMenu>('/deployments/reserved/options', {
    orgId,
    params: { modelId: input.modelId, versionId: input.versionId },
  })
}

/** POST /deployments/reserved — prepaid purchase; the wallet is debited
 *  up-front inside the call (insufficient balance → error surfaces, no row).
 *
 *  The body carries the QUOTE HANDLE, never a plan: the arrangement was chosen
 *  server-side at quote time and the handle is what freezes it. The handle IS
 *  the idempotency key — the same handle with the same duration and name
 *  replays to the original deployment without a second debit, and the same
 *  handle with a different payload is refused (409 RESERVED_QUOTE_CONSUMED).
 *  So no client-generated key is sent: one would break the replay. */
export function purchaseReservedDeployment(
  orgId: string,
  payload: {
    /** The opaque handle from `quoteReservedEndpoint`. */
    handle: string
    duration: ReservedDuration
    name: string
    /** gh #199 — client-project attribution; omit for unattributed. */
    projectId?: string
  },
): Promise<ReservedEndpointPurchase> {
  return apiFetch<ReservedEndpointPurchase>('/deployments/reserved', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
}

/** GET /deployments/:id/reserved-price — the tier table of a bought endpoint.
 *  404 when the deployment is unknown, 409 when it is not a prepaid reserved
 *  endpoint. */
export function fetchReservedPrice(orgId: string, deploymentId: string): Promise<ReservedPriceTable> {
  return apiFetch<ReservedPriceTable>(`/deployments/${deploymentId}/reserved-price`, { orgId })
}

/** GET /deployments/reserved/packages — the BILLING tenant price list
 *  (ADR-0041 Track B). Every row is priced by the backend's purchase path, so
 *  a listed package is exactly what buying it debits. `gpuType` narrows the
 *  list to one card's band (a member card resolves to its band server-side);
 *  `gpuCount` prices the whole package — never multiply the 1-card figure by
 *  the count.
 *
 *  SCOPE: the billing price table, not the deploy path (#41, #47 §五). */
export function fetchReservedPackages(
  orgId: string,
  params?: { gpuType?: string; gpuCount?: number },
): Promise<ReservedPackagesPage> {
  return apiFetch<ReservedPackagesPage>('/deployments/reserved/packages', {
    orgId,
    params: {
      ...(params?.gpuType ? { gpuType: params.gpuType } : {}),
      ...(params?.gpuCount !== undefined ? { gpuCount: params.gpuCount } : {}),
    },
  })
}

/** POST /deployments/:deploymentId/renew — extends reservedUntil by `duration`
 *  on top of max(now, current expiry); prepaid rows only. CAS: the caller must
 *  pass the `reservedUntil` it observed — a stale value answers 409 (refetch).
 *  The CAS base IS the idempotency key, so no client key is sent. */
export function renewReservedDeployment(
  orgId: string,
  deploymentId: string,
  duration: ReservedDuration,
  expectedReservedUntil: string,
): Promise<ReservedEndpointPurchase> {
  return apiFetch<ReservedEndpointPurchase>(`/deployments/${deploymentId}/renew`, {
    method: 'POST',
    orgId,
    body: JSON.stringify({ duration, expectedReservedUntil }),
  })
}
