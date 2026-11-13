// The reserved endpoint BASIS (ADR-0052 / #47) — the rungs the platform
// sells, the price of one promise, and the wallet movement that pays it.
//
// ONE owner for the money: the menu, the quote, the purchase and the renewal
// all read these rungs and this one price function, so preview ≡ bill holds
// inside the mock too (ADR-0052 decision 12). Nothing here knows a machine.

import { newId, isoNow } from '../../db'
import type { Ctx } from '../../router'
import type {
  Db,
  DeclaredSpecRow,
  DeploymentRow,
  ModelRow,
  ModelVersionRow,
  ReservedDurationRow,
} from '../../rows'

/** The ladders the platform prices — powers of two, and the platform sells
 *  the NEXT rung up: a declared 100 tok/s is sold as the 128 rung. */
export const RESERVED_SPEED_LADDER = [8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096]
export const RESERVED_CONTEXT_LADDER = [1024, 2048, 4096, 8192, 16384, 32768, 65536, 131072, 262144]
export const RESERVED_CONCURRENCY_LADDER = [1, 2, 4, 8, 16, 32, 64]

/** The SPEECH arm's speed ladder (ADR-0084 decision 1): RTF multiples, 1× =
 *  realtime, doubling to 8×. No context ladder exists on this arm. */
export const RESERVED_RTF_LADDER = [1, 2, 4, 8]

/** The detected families the speech arm serves (the backend's own set). The
 *  ARM is the version's fact, not the request's (ADR-0084). */
const SPEECH_FAMILIES = new Set(['whisper', 'sensevoice', 'cosyvoice'])

export type ReservedArm = 'llm' | 'speech'

export function reservedArmOf(version: ModelVersionRow): ReservedArm {
  return SPEECH_FAMILIES.has(version.detectionResult?.family ?? '') ? 'speech' : 'llm'
}

/** The window a tier buys (seconds) and the duration multiplier over the base
 *  rate — the SAME shape the platform prices with
 *  (F:/InferenceAndTrain/src/modules/deployment-lifecycle/service.ts:669-677,
 *  766-776): the package is all-inclusive, so the unit multiplier DECAYS with
 *  the window and the TOTAL price grows ~linearly with it. A quarter is ~57×
 *  a day, not 6× — the earlier mock factors (1 / 1.6 / 2.8 / 6) had the shape
 *  backwards, so every price a developer read in dev taught the wrong
 *  economics ("a longer commitment is nearly free"). */
export const RESERVED_TIER_WINDOWS: Record<ReservedDurationRow, { seconds: number; multiplier: number }> = {
  day: { seconds: 86_400, multiplier: 1.8 },
  week: { seconds: 604_800, multiplier: 1.4 },
  month: { seconds: 2_592_000, multiplier: 1.3 },
  quarter: { seconds: 7_776_000, multiplier: 1.15 },
}

/** The mock's ONE price function (ADR-0052 decision 12 — preview ≡ bill). It
 *  prices the PROMISE (the three ladder rungs) and the window; it never
 *  prices a machine. The unit is one "promise weight" — the smallest rung on
 *  each ladder, once. The BASE RATE is the mock's own (the platform's rate is
 *  per card-second, and the mock never names a card) — but the shape around
 *  it is the platform's. */
const RESERVED_CENTS_PER_WEIGHT_DAY = 76

/** The handle's window: 30 minutes, single use. */
export const RESERVED_QUOTE_TTL_MS = 30 * 60 * 1000

/** ADR-0082 decision 7 — the first load's delivery class. */
export type StartupClass = 'hot' | 'cold'

/** ADR-0082 decision 8 — the quote's band window. No `estimatedReadyAt`: a
 *  quote has no anchor instant yet. */
export type StartupEstimate = {
  samples: number
  p90Ms: number | null
  observedMinMs: number | null
  observedMaxMs: number | null
  provenance: 'measured' | 'derived' | 'heuristic' | 'quote'
}

export type ReservedStartup = {
  startupClass: StartupClass
  startupEstimate: StartupEstimate | null
}

/** Demo evidence for the two estimate shapes (ADR-0082's measured legs):
 *  the 0.6B cold band is below the 20-sample floor, so it publishes the raw
 *  interval; the hot projection carries a P90 so the percentile branch is
 *  demoable too. */
const COLD_START_WINDOW: StartupEstimate = {
  samples: 3,
  p90Ms: null,
  observedMinMs: 280_666,
  observedMaxMs: 342_050,
  provenance: 'measured',
}
const HOT_START_WINDOW: StartupEstimate = {
  samples: 24,
  p90Ms: 285_000,
  observedMinMs: 279_000,
  observedMaxMs: 342_050,
  provenance: 'derived',
}

/**
 * The quote's startup facts for one version.
 *
 * The mock has no shelf, so a hub-pinned version stands in for the hot class
 * (the real verdict is an ALL-sha attestation on every seatable provider,
 * ADR-0082 decision 3). The estimate follows the parameter band: the 0.6B
 * models demonstrate the measured interval (cold) and the P90 (hot); the 8B
 * model has no samples, so it demonstrates the honest `null` — never a
 * console-side default and never a mixed-card figure.
 */
export function reservedStartup(version: ModelVersionRow): ReservedStartup {
  const hot = version.source === 'hub' && !!version.hubRef
  const startupClass: StartupClass = hot ? 'hot' : 'cold'
  if (hot) return { startupClass, startupEstimate: HOT_START_WINDOW }
  const params = version.detectionResult?.parameterCount
  if (typeof params === 'number' && params <= 2) {
    return { startupClass, startupEstimate: COLD_START_WINDOW }
  }
  return { startupClass, startupEstimate: null }
}

/** The next rung up on a ladder, or null when the declaration is above the
 *  ladder's top rung (nothing can be promised for it). */
export function ladderRung(ladder: number[], value: number): number | null {
  for (const rung of ladder) if (rung >= value) return rung
  return null
}

/** The price of one window for one promise (CNY cents) — base rate × window
 *  length × the duration multiplier, the platform's own shape. The weight is
 *  the promise in the arm's own rungs: tokens/s × context × streams, or the
 *  RTF multiple × streams (ADR-0084) — one owner for both arms. */
export function reservedPriceCents(spec: DeclaredSpecRow, duration: ReservedDurationRow): number {
  const weight =
    'speedRtf' in spec
      ? (spec.speedRtf / RESERVED_RTF_LADDER[0]!) * spec.peakConcurrency
      : (spec.speedTps / RESERVED_SPEED_LADDER[0]!) *
        (spec.contextLength / RESERVED_CONTEXT_LADDER[0]!) *
        spec.peakConcurrency
  const window = RESERVED_TIER_WINDOWS[duration]
  const dayCents = RESERVED_CENTS_PER_WEIGHT_DAY * weight
  return Math.ceil(dayCents * (window.seconds / 86_400) * window.multiplier)
}


/** The tier price of a BOUGHT row — read from the quote it was bought from,
 *  so the renewal preview ≡ the renewal debit. */
export function rowTierPrice(db: Db, row: DeploymentRow, duration: ReservedDurationRow): number {
  const quote = row.reservedQuoteHandle ? db.reservedQuotes.find((q) => q.handle === row.reservedQuoteHandle) : null
  if (quote) return quote.tiers.find((t) => t.duration === duration)?.priceCents ?? 0
  return row.declaredSpec ? reservedPriceCents(row.declaredSpec, duration) : 0
}

/** The token arm's declaration (ADR-0052) — usage numbers, no machine facts
 *  and no quantization knob (the platform picks the served arithmetic). */
export type ReservedLlmDeclaration = {
  modelId: string
  versionId: string
  speedTps: number
  contextLength: number
  peakConcurrency: number
}

/** The speech arm's declaration (ADR-0084) — RTF per stream and streams; no
 *  context axis exists, and the arm is the version's own fact. */
export type ReservedSpeechDeclaration = {
  modelId: string
  versionId: string
  speedRtf: number
  peakConcurrency: number
}

export type ReservedDeclaration = ReservedLlmDeclaration | ReservedSpeechDeclaration

/** The arm a declaration was written for — field presence, as on the wire. */
export function declarationArm(decl: ReservedDeclaration): ReservedArm {
  return 'speedRtf' in decl ? 'speech' : 'llm'
}

/** A named refusal — the wire vocabulary is exactly two codes; the finer
 *  diagnosis stays in `detail`. */
export type ReservedRefusal = { code: 'no_measurement' | 'over_limit'; detail: string }

/** A counterfactual the buyer can adopt as ONE CLICK. `params` is a complete
 *  re-sendable declaration; it carries no price.
 *
 *  The direction comes from the axis that bound the arrangement — a
 *  concurrency-bound declaration is answered with a lower concurrency rung
 *  (ADR-0072), because the promise is per-stream AT the declared concurrency. */
export type ReservedAlternative = {
  kind: 'lower_speed' | 'lower_context' | 'lower_concurrency' | 'other_version'
  params: ReservedDeclaration
}

/** The mock's sellability rule — a wire-faithful stand-in, NOT a sizing
 *  engine. Two named reasons and nothing else:
 *
 *   no_measurement — nothing has been measured for this version, so the
 *                    platform cannot promise anything about it.
 *   over_limit     — the declaration asks for more than the ladders top out
 *                    at, so the platform cannot promise it.
 *
 *  The finer matcher diagnosis stays in `detail`. */
export function reservedRefusals(version: ModelVersionRow, decl: ReservedDeclaration): ReservedRefusal[] {
  const refusals: ReservedRefusal[] = []
  const over: string[] = []
  const concurrency = ladderRung(RESERVED_CONCURRENCY_LADDER, decl.peakConcurrency)
  if ('speedRtf' in decl) {
    const rtf = ladderRung(RESERVED_RTF_LADDER, decl.speedRtf)
    if (rtf === null) over.push(`${decl.speedRtf}× realtime is above the top rung (${RESERVED_RTF_LADDER.at(-1)}×)`)
  } else {
    const speed = ladderRung(RESERVED_SPEED_LADDER, decl.speedTps)
    const context = ladderRung(RESERVED_CONTEXT_LADDER, decl.contextLength)
    if (speed === null) over.push(`${decl.speedTps} tok/s is above the top rung (${RESERVED_SPEED_LADDER.at(-1)} tok/s)`)
    if (context === null) over.push(`${decl.contextLength} tokens of context is above the top rung (${RESERVED_CONTEXT_LADDER.at(-1)} tokens)`)
  }
  if (concurrency === null) over.push(`${decl.peakConcurrency} concurrent streams is above the top rung (${RESERVED_CONCURRENCY_LADDER.at(-1)})`)
  if (over.length > 0) {
    refusals.push({ code: 'over_limit', detail: `The declaration exceeds what the platform can promise — ${over.join('; ')}` })
  }
  if (!version.detectionResult?.architecture) {
    refusals.push({
      code: 'no_measurement',
      detail: `Nothing has been measured for version ${version.id} (${version.lifecycleState}) — the platform will not promise an endpoint for an unmeasured checkpoint`,
    })
  }
  return refusals
}

/** The counterfactuals a refusal offers. Each candidate is RE-SOLVED before
 *  it is offered, so the console never gets a button that leads to another
 *  refusal — an alternative that is still refused is dropped. */
export function reservedAlternatives(
  db: Db,
  model: ModelRow,
  version: ModelVersionRow,
  decl: ReservedDeclaration,
): ReservedAlternative[] {
  const candidates: ReservedAlternative[] = []
  if ('speedRtf' in decl) {
    // The speech arm's only speed counterfactual is a lower RTF rung; there
    // is no context to lower.
    if (ladderRung(RESERVED_RTF_LADDER, decl.speedRtf) === null) {
      candidates.push({ kind: 'lower_speed', params: { ...decl, speedRtf: RESERVED_RTF_LADDER.at(-1)! } })
    }
  } else {
    if (ladderRung(RESERVED_SPEED_LADDER, decl.speedTps) === null) {
      candidates.push({ kind: 'lower_speed', params: { ...decl, speedTps: RESERVED_SPEED_LADDER.at(-1)! } })
    }
    if (ladderRung(RESERVED_CONTEXT_LADDER, decl.contextLength) === null) {
      candidates.push({ kind: 'lower_context', params: { ...decl, contextLength: RESERVED_CONTEXT_LADDER.at(-1)! } })
    }
  }
  if (ladderRung(RESERVED_CONCURRENCY_LADDER, decl.peakConcurrency) === null) {
    // The promise is per-stream AT the declared concurrency, so a concurrency
    // the platform never rung is answered with the rung it did measure.
    candidates.push({
      kind: 'lower_concurrency',
      params: { ...decl, peakConcurrency: RESERVED_CONCURRENCY_LADDER.at(-1)! },
    })
  }
  if (!version.detectionResult?.architecture) {
    // A sibling version of the SAME model that HAS been measured — the one
    // counterfactual that answers "nothing measured for this checkpoint".
    // The sibling must serve the SAME arm: a token version cannot take a
    // speech declaration (and the reverse is a 400).
    const arm = reservedArmOf(version)
    const sibling = db.versions.find(
      (v) =>
        v.modelId === model.id &&
        v.id !== version.id &&
        v.orgId === model.orgId &&
        v.lifecycleState === 'available' &&
        reservedArmOf(v) === arm &&
        Boolean(v.detectionResult?.architecture),
    )
    if (sibling) candidates.push({ kind: 'other_version', params: { ...decl, versionId: sibling.id } })
  }
  return candidates.filter((candidate) => {
    const candidateVersion = db.versions.find((v) => v.id === candidate.params.versionId)
    if (!candidateVersion) return false
    if (reservedArmOf(candidateVersion) !== declarationArm(candidate.params)) return false
    return reservedRefusals(candidateVersion, candidate.params).length === 0
  })
}

/** The `reserved_endpoint` ledger debit — the wallet pays the tier price, and
 *  the charge is attributed to the client project when there is one (gh #199).
 *  The key is server-derived and stable, so the same order is never billed
 *  twice.
 *
 *  STRICT DEBIT — the mirror of the backend's `debitBalance`
 *  (`contract-settlement/service.ts:828-873`): the pooled prepaid balance pays
 *  the tier price BEFORE the row lands. No balance row -> 404
 *  BALANCE_NOT_FOUND; not enough money -> 409 BALANCE_INSUFFICIENT. A refused
 *  debit leaves NO ledger row and NO change to the balance, and the caller
 *  refuses the whole purchase. The mock used to write a debit row and leave
 *  the balance untouched, which made every purchase free and hid the one
 *  refusal the console must be able to render.
 *
 *  The result is returned instead of thrown: the caller owns the HTTP answer
 *  (the mock's `fail()` envelope), and a refusal must leave no row behind. */
export type DebitResult =
  | { ok: true }
  | { ok: false; status: 404 | 409; code: string; message: string }
export function debitReservedEndpoint(
  ctx: Ctx,
  orgId: string,
  amountCents: number,
  projectId: string | null,
  idempotencyKey: string,
): DebitResult {
  // A replayed order was already billed: it is not billed twice, and it is
  // not refused for money either (the money already left).
  if (ctx.db.contractBalanceEntries.some((e) => e.idempotencyKey === idempotencyKey)) return { ok: true }
  // No auto-created zero balance here: the backend refuses a debit for an org
  // with no balance row at all (404), and a zero balance would hide that.
  const balance = ctx.db.contractBalances.find((b) => b.orgId === orgId)
  if (!balance) {
    return {
      ok: false,
      status: 404,
      code: 'contract-settlement.BALANCE_NOT_FOUND',
      message: 'No prepaid balance for this organization',
    }
  }
  if (balance.balanceCents < amountCents) {
    return {
      ok: false,
      status: 409,
      code: 'contract-settlement.BALANCE_INSUFFICIENT',
      message: `Debit of ${amountCents} exceeds balance ${balance.balanceCents}`,
    }
  }
  const nowIso = isoNow(ctx.db.now)
  balance.balanceCents -= amountCents
  balance.updatedAt = nowIso
  ctx.db.contractBalanceEntries.push({
    id: newId('ent'),
    orgId,
    balanceId: balance.id,
    direction: 'debit',
    amountCents,
    meterKey: 'reserved_endpoint',
    projectId: projectId ?? undefined,
    idempotencyKey,
    createdAt: nowIso,
  })
  return { ok: true }
}
