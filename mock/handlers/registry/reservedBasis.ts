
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

export const RESERVED_SPEED_LADDER = [8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096]
export const RESERVED_CONTEXT_LADDER = [1024, 2048, 4096, 8192, 16384, 32768, 65536, 131072, 262144]
export const RESERVED_CONCURRENCY_LADDER = [1, 2, 4, 8, 16, 32, 64]

export const RESERVED_RTF_LADDER = [1, 2, 4, 8]

const SPEECH_FAMILIES = new Set(['whisper', 'sensevoice', 'cosyvoice'])

export type ReservedArm = 'llm' | 'speech'

export function reservedArmOf(version: ModelVersionRow): ReservedArm {
  return SPEECH_FAMILIES.has(version.detectionResult?.family ?? '') ? 'speech' : 'llm'
}

export const RESERVED_TIER_WINDOWS: Record<ReservedDurationRow, { seconds: number; multiplier: number }> = {
  day: { seconds: 86_400, multiplier: 1.8 },
  week: { seconds: 604_800, multiplier: 1.4 },
  month: { seconds: 2_592_000, multiplier: 1.3 },
  quarter: { seconds: 7_776_000, multiplier: 1.15 },
}

const RESERVED_CENTS_PER_WEIGHT_DAY = 76

export const RESERVED_QUOTE_TTL_MS = 30 * 60 * 1000

export type StartupClass = 'hot' | 'cold'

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

export function ladderRung(ladder: number[], value: number): number | null {
  for (const rung of ladder) if (rung >= value) return rung
  return null
}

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


export function rowTierPrice(db: Db, row: DeploymentRow, duration: ReservedDurationRow): number {
  const quote = row.reservedQuoteHandle ? db.reservedQuotes.find((q) => q.handle === row.reservedQuoteHandle) : null
  if (quote) return quote.tiers.find((t) => t.duration === duration)?.priceCents ?? 0
  return row.declaredSpec ? reservedPriceCents(row.declaredSpec, duration) : 0
}

export type ReservedLlmDeclaration = {
  modelId: string
  versionId: string
  speedTps: number
  contextLength: number
  peakConcurrency: number
}

export type ReservedSpeechDeclaration = {
  modelId: string
  versionId: string
  speedRtf: number
  peakConcurrency: number
}

export type ReservedDeclaration = ReservedLlmDeclaration | ReservedSpeechDeclaration

export function declarationArm(decl: ReservedDeclaration): ReservedArm {
  return 'speedRtf' in decl ? 'speech' : 'llm'
}

export type ReservedRefusal = { code: 'no_measurement' | 'over_limit'; detail: string }

export type ReservedAlternative = {
  kind: 'lower_speed' | 'lower_context' | 'lower_concurrency' | 'other_version'
  params: ReservedDeclaration
}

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

export function reservedAlternatives(
  db: Db,
  model: ModelRow,
  version: ModelVersionRow,
  decl: ReservedDeclaration,
): ReservedAlternative[] {
  const candidates: ReservedAlternative[] = []
  if ('speedRtf' in decl) {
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
    candidates.push({
      kind: 'lower_concurrency',
      params: { ...decl, peakConcurrency: RESERVED_CONCURRENCY_LADDER.at(-1)! },
    })
  }
  if (!version.detectionResult?.architecture) {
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
  if (ctx.db.contractBalanceEntries.some((e) => e.idempotencyKey === idempotencyKey)) return { ok: true }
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
