import { apiFetch } from '@/lib/api'
import type { DedicatedProfilePublicSummary, Deployment } from '@/types/api'

export type ReservedDuration = 'day' | 'week' | 'month' | 'quarter'

export type ReservedDeployment = Deployment & {
  billingMode?: 'metered' | 'internal' | 'prepaid'
  keepWarm?: boolean
  reservedUntil?: string | null
}

export type ReservedEndpointPurchase = {
  deployment: ReservedDeployment
  paidCents: number
  reservedUntil: string
  duration: ReservedDuration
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

export type ReservedDeclarationInput = ReservedLlmDeclaration | ReservedSpeechDeclaration

export type ReservedTierAvailability = 'available' | 'unavailable'

export type ReservedTier = {
  duration: ReservedDuration
  priceCents: number
  availability: ReservedTierAvailability
}

export type ReservedEcho = ReservedDeclarationInput

export type ReservedRefusalCode =
  | 'no_measurement'
  | 'over_limit'
  | 'no_capacity'
  | 'cold_start_over_budget'

export type ReservedRefusal = {
  code: ReservedRefusalCode
  detail: string
}

const CAPACITY_DETAIL = /no deliverable capacity/i

export function reservedRefusalVerdict(reason: ReservedRefusal): ReservedRefusalCode {
  if (reason.code === 'no_capacity') return 'no_capacity'
  if (reason.code === 'over_limit' && CAPACITY_DETAIL.test(reason.detail)) return 'no_capacity'
  return reason.code
}

export type ReservedAlternativeKind =
  | 'lower_speed'
  | 'lower_context'
  | 'lower_concurrency'
  | 'other_version'

export type ReservedAlternative = {
  kind: ReservedAlternativeKind
  params: ReservedDeclarationInput
}

export type ReservedStartupClass = 'hot' | 'cold'

export type ReservedStartupEstimate = {
  samples: number
  p90Ms: number | null
  observedMinMs: number | null
  observedMaxMs: number | null
  provenance: 'measured' | 'derived' | 'heuristic' | 'quote'
}

export type ReservedSellableQuote = {
  sellable: true
  handle: string
  expiresAt: string
  echo: ReservedEcho
  tiers: ReservedTier[]
  warnings: string[]
  startupClass: ReservedStartupClass
  startupEstimate: ReservedStartupEstimate | null
  dedicated?: DedicatedProfilePublicSummary
}

export type ReservedUnsellableQuote = {
  sellable: false
  reasons: ReservedRefusal[]
  alternatives: ReservedAlternative[]
}

export type ReservedRefusalPacket = {
  reasons: ReservedRefusal[]
  alternatives: ReservedAlternative[]
}

export type ReservedQuote = ReservedSellableQuote | ReservedUnsellableQuote

export type ReservedStartupWait =
  | { kind: 'percentile'; samples: number; p90Seconds: number }
  | { kind: 'interval'; samples: number; minSeconds: number; maxSeconds: number }

const msToSeconds = (ms: number): number => Math.max(1, Math.round(ms / 1000))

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

export type ReservedMenuContext = {
  contextLength: number
  peakConcurrency: number[]
}

export type ReservedLlmMenuSpeed = {
  speedTps: number
  contexts: ReservedMenuContext[]
}

export type ReservedSpeechMenuSpeed = {
  speedRtf: number
  peakConcurrency: number[]
}

export type ReservedMenuSpeed = ReservedLlmMenuSpeed | ReservedSpeechMenuSpeed

export type ReservedMenu = {
  sellable: boolean
  speeds: ReservedMenuSpeed[]
  reasons?: ReservedRefusal[]
  alternatives?: ReservedAlternative[]
  dedicated?: DedicatedProfilePublicSummary
}

export type ReservedPriceTable = {
  tiers: ReservedTier[]
}

export const reservedEndpointKeys = {
  modelPriceHint: (orgId: string | null, modelId: string, versionId: string) =>
    ['deployments', 'model-price-hint', orgId, modelId, versionId] as const,
}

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

export function fetchReservedOptions(
  orgId: string,
  input: { modelId: string; versionId: string },
): Promise<ReservedMenu> {
  return apiFetch<ReservedMenu>('/deployments/reserved/options', {
    orgId,
    params: { modelId: input.modelId, versionId: input.versionId },
  })
}

export function purchaseReservedDeployment(
  orgId: string,
  payload: {
    handle: string
    duration: ReservedDuration
    name: string
    projectId?: string
  },
): Promise<ReservedEndpointPurchase> {
  return apiFetch<ReservedEndpointPurchase>('/deployments/reserved', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
}

export function fetchReservedPrice(orgId: string, deploymentId: string): Promise<ReservedPriceTable> {
  return apiFetch<ReservedPriceTable>(`/deployments/${deploymentId}/reserved-price`, { orgId })
}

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
