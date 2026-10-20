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

/** The window a tier buys (seconds) and how much more a longer commitment
 *  costs. The factor is SUB-linear: a longer commitment costs more, but the
 *  standing arrangement is already paid for. */
export const RESERVED_TIER_WINDOWS: Record<ReservedDurationRow, { seconds: number; factor: number }> = {
  day: { seconds: 86_400, factor: 1 },
  week: { seconds: 604_800, factor: 1.6 },
  month: { seconds: 2_592_000, factor: 2.8 },
  quarter: { seconds: 7_776_000, factor: 6 },
}

/** The mock's ONE price function (ADR-0052 decision 12 — preview ≡ bill). It
 *  prices the PROMISE (the three ladder rungs) and the window; it never
 *  prices a machine. The unit is one "promise weight" — the smallest rung on
 *  each ladder, once. */
const RESERVED_CENTS_PER_WEIGHT_DAY = 76

/** The handle's window: 30 minutes, single use. */
export const RESERVED_QUOTE_TTL_MS = 30 * 60 * 1000

/** The next rung up on a ladder, or null when the declaration is above the
 *  ladder's top rung (nothing can be promised for it). */
export function ladderRung(ladder: number[], value: number): number | null {
  for (const rung of ladder) if (rung >= value) return rung
  return null
}

/** The price of one window for one promise (CNY cents). */
export function reservedPriceCents(spec: DeclaredSpecRow, duration: ReservedDurationRow): number {
  const weight =
    (spec.speedTps / RESERVED_SPEED_LADDER[0]!) *
    (spec.contextLength / RESERVED_CONTEXT_LADDER[0]!) *
    spec.peakConcurrency
  const dayCents = Math.ceil(RESERVED_CENTS_PER_WEIGHT_DAY * weight)
  return Math.ceil(dayCents * RESERVED_TIER_WINDOWS[duration].factor)
}


/** The tier price of a BOUGHT row — read from the quote it was bought from,
 *  so the renewal preview ≡ the renewal debit. */
export function rowTierPrice(db: Db, row: DeploymentRow, duration: ReservedDurationRow): number {
  const quote = row.reservedQuoteHandle ? db.reservedQuotes.find((q) => q.handle === row.reservedQuoteHandle) : null
  if (quote) return quote.tiers.find((t) => t.duration === duration)?.priceCents ?? 0
  return row.declaredSpec ? reservedPriceCents(row.declaredSpec, duration) : 0
}

/** The buyer's declaration — four usage numbers, no machine facts and no
 *  quantization knob (the platform picks the served arithmetic). */
export type ReservedDeclaration = {
  modelId: string
  versionId: string
  speedTps: number
  contextLength: number
  peakConcurrency: number
}

/** A named refusal — the wire vocabulary is exactly two codes; the finer
 *  diagnosis stays in `detail`. */
export type ReservedRefusal = { code: 'no_measurement' | 'over_limit'; detail: string }

/** A counterfactual the buyer can adopt as ONE CLICK. `params` is a complete
 *  re-sendable declaration; it carries no price. */
export type ReservedAlternative = {
  kind: 'lower_speed' | 'lower_context' | 'other_version'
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
  const speed = ladderRung(RESERVED_SPEED_LADDER, decl.speedTps)
  const context = ladderRung(RESERVED_CONTEXT_LADDER, decl.contextLength)
  const concurrency = ladderRung(RESERVED_CONCURRENCY_LADDER, decl.peakConcurrency)
  const over: string[] = []
  if (speed === null) over.push(`${decl.speedTps} tok/s is above the top rung (${RESERVED_SPEED_LADDER.at(-1)} tok/s)`)
  if (context === null) over.push(`${decl.contextLength} tokens of context is above the top rung (${RESERVED_CONTEXT_LADDER.at(-1)} tokens)`)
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
  if (ladderRung(RESERVED_SPEED_LADDER, decl.speedTps) === null) {
    candidates.push({ kind: 'lower_speed', params: { ...decl, speedTps: RESERVED_SPEED_LADDER.at(-1)! } })
  }
  if (ladderRung(RESERVED_CONTEXT_LADDER, decl.contextLength) === null) {
    candidates.push({ kind: 'lower_context', params: { ...decl, contextLength: RESERVED_CONTEXT_LADDER.at(-1)! } })
  }
  if (!version.detectionResult?.architecture) {
    // A sibling version of the SAME model that HAS been measured — the one
    // counterfactual that answers "nothing measured for this checkpoint".
    const sibling = db.versions.find(
      (v) =>
        v.modelId === model.id &&
        v.id !== version.id &&
        v.orgId === model.orgId &&
        v.lifecycleState === 'available' &&
        Boolean(v.detectionResult?.architecture),
    )
    if (sibling) candidates.push({ kind: 'other_version', params: { ...decl, versionId: sibling.id } })
  }
  return candidates.filter((candidate) => {
    const candidateVersion = db.versions.find((v) => v.id === candidate.params.versionId)
    if (!candidateVersion) return false
    return reservedRefusals(candidateVersion, candidate.params).length === 0
  })
}

/** The `reserved_endpoint` ledger debit — the wallet pays the tier price, and
 *  the charge is attributed to the client project when there is one (gh #199).
 *  The key is server-derived and stable, so the same order is never billed
 *  twice. */
export function debitReservedEndpoint(
  ctx: Ctx,
  orgId: string,
  amountCents: number,
  projectId: string | null,
  idempotencyKey: string,
): void {
  if (ctx.db.contractBalanceEntries.some((e) => e.idempotencyKey === idempotencyKey)) return
  const nowIso = isoNow(ctx.db.now)
  let balance = ctx.db.contractBalances.find((x) => x.orgId === orgId)
  if (!balance) {
    balance = { id: newId('bal'), orgId, balanceCents: 0, remainderMillicents: 0, expiresAt: null, state: 'active', createdAt: nowIso, updatedAt: nowIso }
    ctx.db.contractBalances.push(balance)
  }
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
}
