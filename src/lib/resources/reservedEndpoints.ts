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

/** The token arm's declaration (ADR-0052). The model names its own size bucket
 *  and its own native window; neither is an input — and the served arithmetic
 *  is the platform's choice (ADR-0052 decision 6), never the buyer's. */
export type ReservedLlmDeclaration = {
  modelId: string
  versionId: string
  /** Tokens per second promised to ONE stream. */
  speedTps: number
  /** Context window the endpoint must serve. */
  contextLength: number
  /** Peak simultaneous streams. */
  peakConcurrency: number
}

/** The speech arm's declaration (ADR-0084). A speech request is a clip, not a
 *  growing prompt: the promise is real-time factor per stream and there is no
 *  context axis — a `contextLength` on this body is a caller bug, not a
 *  declaration. The arm is the VERSION's fact, never the request's. */
export type ReservedSpeechDeclaration = {
  modelId: string
  versionId: string
  /** Audio seconds served per wall-clock second, per stream. */
  speedRtf: number
  /** Peak simultaneous streams. */
  peakConcurrency: number
}

/** What a buyer states — the arm follows the version's own family (ADR-0084).
 *  The wire carries no `declarationKind`: `speedRtf` versus `speedTps` is the
 *  discriminant, and the console reads the arm off the MENU the same way. */
export type ReservedDeclarationInput = ReservedLlmDeclaration | ReservedSpeechDeclaration

/** A tier's buyability. The platform publishes no warm-up state: every tier it
 *  priced reads `available`, and `unavailable` means the platform will not open
 *  that window (ADR-0060 retired the per-tier warm-up precondition). */
export type ReservedTierAvailability = 'available' | 'unavailable'

/** One purchasable window: its all-inclusive price (CNY cents) and whether it
 *  can be bought right now. */
export type ReservedTier = {
  duration: ReservedDuration
  priceCents: number
  availability: ReservedTierAvailability
}

/** The LADDER-NORMALIZED numbers the platform priced — a declared 100 tok/s is
 *  sold as the 128 rung (a declared 1.5× is sold as the 2× rung). The panel
 *  shows these, not the raw input: what is displayed is what is promised. */
export type ReservedEcho = ReservedDeclarationInput

/** The refusal vocabulary (ADR-0052 decision 10): the declaration is too big
 *  (`over_limit`), nothing measured can back it (`no_measurement`), or the
 *  declaration is fine and the platform has no deliverable provider behind a
 *  card that fits it (`no_capacity`, gh #273). A deployment that predates the
 *  third code sends it under `over_limit` with the capacity detail, so the
 *  panel reads BOTH shapes. The FOURTH code (ADR-0088, gh #296) is the same
 *  capacity axis with a different remedy: the room exists, but the platform's
 *  own measurements say this configuration cannot come up inside the committed
 *  cold-start budget, so waiting changes nothing — and, like `no_capacity`, it
 *  is never advice to shrink a declaration the platform already accepts. */
export type ReservedRefusalCode =
  | 'no_measurement'
  | 'over_limit'
  | 'no_capacity'
  | 'cold_start_over_budget'

/** One named reason a declaration is not sellable. */
export type ReservedRefusal = {
  code: ReservedRefusalCode
  detail: string
}

/**
 * The verdict the panel renders for one reason (gh #74).
 *
 * `no_capacity` and `over_limit` need DIFFERENT advice: only the over-limit
 * one asks the buyer to shrink the declaration. A capacity refusal means the
 * declaration was fine and the platform was full, so shrinking it cannot buy
 * back a sold-out card — and a customer told to shrink it will do so and get
 * the same refusal back. The wire publishes the code itself; a deployment
 * that predates it rides `over_limit` and marks the verdict in the platform's
 * own machine-free detail, which was the only distinction it carried.
 */
const CAPACITY_DETAIL = /no deliverable capacity/i

/** What the panel SAYS a refusal means — the code, or the old wire's marker. */
export function reservedRefusalVerdict(reason: ReservedRefusal): ReservedRefusalCode {
  if (reason.code === 'no_capacity') return 'no_capacity'
  if (reason.code === 'over_limit' && CAPACITY_DETAIL.test(reason.detail)) return 'no_capacity'
  return reason.code
}

/** What a refused declaration could become instead. `params` is a COMPLETE
 *  re-sendable declaration — adopting one replaces the whole declaration and
 *  re-quotes; it is never a client-side transform of the current input.
 *  `lower_context` exists only on the token arm: a speech declaration has no
 *  context to lower. */
export type ReservedAlternativeKind =
  | 'lower_speed'
  | 'lower_context'
  | 'lower_concurrency'
  | 'other_version'

export type ReservedAlternative = {
  kind: ReservedAlternativeKind
  params: ReservedDeclarationInput
}

/** ADR-0082 decision 7 — the delivery class of the FIRST load: `hot` when
 *  every weight sha of the version's pinned hub commit is an attested replica
 *  on every provider that could seat the arrangement, `cold` otherwise
 *  (including every unknown). It is a delivery property, not a machine fact:
 *  no card, count, band, TP/PP, VRAM or rate crosses the wire. */
export type ReservedStartupClass = 'hot' | 'cold'

/** ADR-0082 decision 8 — the version BAND's measured cold-start window on the
 *  quote's card slice (rolling 30 days, 20-sample floor per band).
 *
 *  TWO shapes: at/above the floor `p90Ms` is present (`provenance:'derived'`);
 *  below it only the observed `observedMinMs`–`observedMaxMs` interval is
 *  (`provenance:'measured'`). There is NO `estimatedReadyAt` — a quote has no
 *  anchor instant yet, so the declaration step never promises a ready time.
 *  `null` means the band has no samples; it is never the mixed-card figure. */
export type ReservedStartupEstimate = {
  samples: number
  p90Ms: number | null
  observedMinMs: number | null
  observedMaxMs: number | null
  provenance: 'measured' | 'derived' | 'heuristic' | 'quote'
}

/** A quote the platform will sell: the handle, the promise, the four tiers,
 *  and what the first load will cost in wait (ADR-0082 decisions 7/8). */
export type ReservedSellableQuote = {
  sellable: true
  handle: string
  expiresAt: string
  echo: ReservedEcho
  tiers: ReservedTier[]
  warnings: string[]
  startupClass: ReservedStartupClass
  startupEstimate: ReservedStartupEstimate | null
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

/** The wait the first load is about to cost, resolved into ONE of two shapes.
 *  Percentile when the band has enough samples; the observed interval below
 *  the floor. Neither shape carries a ready time: a quote has no anchor. */
export type ReservedStartupWait =
  | { kind: 'percentile'; samples: number; p90Seconds: number }
  | { kind: 'interval'; samples: number; minSeconds: number; maxSeconds: number }

const msToSeconds = (ms: number): number => Math.max(1, Math.round(ms / 1000))

/** The quote's estimate in display shape. `null` for no samples (or a shape
 *  with neither a percentile nor a full interval) — never a console default. */
export function resolveReservedStartupWait(
  estimate: ReservedStartupEstimate | null,
): ReservedStartupWait | null {
  if (!estimate) return null
  if (estimate.p90Ms != null) {
    return { kind: 'percentile', samples: estimate.samples, p90Seconds: msToSeconds(estimate.p90Ms) }
  }
  if (estimate.observedMinMs != null && estimate.observedMaxMs != null) {
    return {
      kind: 'interval',
      samples: estimate.samples,
      minSeconds: msToSeconds(estimate.observedMinMs),
      maxSeconds: msToSeconds(estimate.observedMaxMs),
    }
  }
  return null
}

/** The concurrency rungs reachable at one (speed, context) pair. */
export type ReservedMenuContext = {
  /** The context rung, in tokens. */
  contextLength: number
  /** Reachable peak-concurrency rungs, ascending. */
  peakConcurrency: number[]
}

/** One reachable token speed and the contexts it reaches. */
export type ReservedLlmMenuSpeed = {
  /** Speed rung, in tokens/s. */
  speedTps: number
  /** Reachable context rungs at this speed, ascending. */
  contexts: ReservedMenuContext[]
}

/** One reachable speech rung (ADR-0084): an RTF multiple and the concurrency
 *  rungs the platform can back at it. No `contexts` — its ABSENCE is the
 *  wire's arm discriminant (plan Appendix A.1: field presence, not a flag). */
export type ReservedSpeechMenuSpeed = {
  /** Speed rung, in real-time multiples. */
  speedRtf: number
  /** Reachable peak-concurrency rungs at this speed, ascending. */
  peakConcurrency: number[]
}

/** A menu speed rung — token arm or speech arm. */
export type ReservedMenuSpeed = ReservedLlmMenuSpeed | ReservedSpeechMenuSpeed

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

/** POST /deployments/:id/renew — buy the next window for a bought endpoint.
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
