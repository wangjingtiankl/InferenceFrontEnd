// Resource module — sizing (/sizing): plan, manual override validation, serverless
// estimate/deploy. React-free. These endpoints answer id-less domain objects
// ({plan}/{result}/{estimate}/{quote} keyed wrappers); openapi.yaml describes
// /sizing/plan's payload as the bare DeploymentPlan, so each fetcher tolerates
// exactly two wire shapes — the documented keyed wrapper and a bare passthrough
// — via a local `w.key ?? w` dig. Nothing else is guessed.
import { apiFetch } from '@/lib/api'
import type { DeploymentPlan, DetectionResult } from '@/types/api'
import type { GpuCatalogWire } from '@/lib/resources/gpu'

/** Serverless four-field user view (deployment-lifecycle module; frontend-contract §7.2). */
export type ServerlessEstimate = {
  estimatedTps: number
  ttftTier: 'standard' | 'low-latency'
  tokenPriceCnyPerMTokens: number
  status: 'ready' | 'queuing' | 'needs_attention' | 'undeployable'
  warnings: string[]
}

/** POST /deployments/serverless — estimate fields flat + deploymentId ('pending' = sold out). */
export type ServerlessDeployResponse = ServerlessEstimate & { deploymentId: string }

/** POST /sizing/validate-override → { result: { valid, plan?, code?, suggestions? } }. */
export type OverrideResult = {
  valid?: boolean
  plan?: DeploymentPlan
  code?: string
  suggestions?: string[]
}

/** Compute DeploymentPlan from a cached DetectionResult + the org's catalog object.
 *  Wire: { plan } wrapper (mock) or bare DeploymentPlan (openapi schema) — both declared. */
export async function planSizing(
  orgId: string,
  payload: { detection: DetectionResult; gpuCatalog: GpuCatalogWire },
): Promise<DeploymentPlan> {
  const w = await apiFetch<DeploymentPlan & { plan?: DeploymentPlan }>('/sizing/plan', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
  return w.plan ?? w
}

/** Validate a manual gpuType/gpuCount override → { result: { valid, plan?, code?, suggestions? } },
 *  bare result tolerated. */
export async function validateOverride(
  orgId: string,
  payload: Record<string, unknown>,
): Promise<OverrideResult> {
  const w = await apiFetch<OverrideResult & { result?: OverrideResult }>('/sizing/validate-override', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
  return w.result ?? w
}

/** POST /sizing/serverless-estimate → { estimate } (openapi documents
 *  {success, estimate} — a bare estimate is tolerated too). */
export async function fetchServerlessEstimate(
  orgId: string,
  payload: { detection: DetectionResult; slo: { ttftSensitive: boolean; concurrency: number } },
): Promise<ServerlessEstimate> {
  const w = await apiFetch<ServerlessEstimate & { estimate?: ServerlessEstimate }>('/sizing/serverless-estimate', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
  return w.estimate ?? w
}

/** POST /deployments/serverless — flat estimate fields + deploymentId. */
export function createServerlessDeployment(
  orgId: string,
  payload: { modelId: string; versionId: string; slo: { ttftSensitive: boolean; concurrency: number } },
): Promise<ServerlessDeployResponse> {
  return apiFetch<ServerlessDeployResponse>('/deployments/serverless', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
}

/**
 * POST /sizing/quote — monthly estimate in plan units (issue 11 item 1).
 * CONFIDENTIALITY: the wire carries no per-unit rates — price is expressed as
 * platformFeeCnyPerMonth + gpuUsageCnyPerMonth + billedGpuHoursPerMonth (the
 * units the customer's own bill reconciles against). Wire: { quote } wrapper, bare quote tolerated.
 */
export type MonthlyQuote = {
  plan: string
  pricingBasis: string
  platformFeeCnyPerMonth: number
  gpuUsageCnyPerMonth: number
  monthlyTotalCny: number
  billedGpuHoursPerMonth: number
  deployment: { gpuType: string; gpuCount: number }
  breakdown: { servingGpuSecondsPerMonth: number; cycleOverheadGpuSecondsPerMonth: number }
  assumptions: string[]
  warnings: string[]
}

export type QuoteVolume = {
  requestsPerMonth: number
  /** Total tokens per request (prompt + completion). */
  avgTokensPerRequest: number
  peakConcurrency: number
  idleTimeoutSeconds?: number
  alwaysOn?: boolean
}

export async function fetchMonthlyQuote(
  orgId: string,
  payload: {
    detection: DetectionResult
    volume: QuoteVolume
    overrides?: Record<string, unknown>
    plan?: string
  },
): Promise<MonthlyQuote> {
  const w = await apiFetch<MonthlyQuote & { quote?: MonthlyQuote }>('/sizing/quote', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
  return w.quote ?? w
}
