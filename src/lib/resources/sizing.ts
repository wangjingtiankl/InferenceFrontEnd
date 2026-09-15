// Resource module — sizing (/sizing): plan, manual override validation, serverless
// estimate/deploy. React-free. These are the ONLY endpoints whose responses the
// generic peeler cannot fully canonicalize by key-name alone — the id-less wrappers
// {plan}/{result}/{estimate} are handled by transport's key-specific guard exceptions
// (see peelToCanonical), so each fetcher below returns the inner domain object for
// BOTH the wrapped backend shape and a bare passthrough.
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

/** Compute DeploymentPlan from a cached DetectionResult + the org's catalog object. */
export function planSizing(
  orgId: string,
  payload: { detection: DetectionResult; gpuCatalog: GpuCatalogWire },
): Promise<DeploymentPlan> {
  // Response {plan: {...}} → peeler's 'plan' exception returns the plan object.
  return apiFetch<import('@/types/api').DeploymentPlan>('/sizing/plan', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
}

/** Validate a manual gpuType/gpuCount override → the result object (peeler's 'result' exception). */
export function validateOverride(
  orgId: string,
  payload: Record<string, unknown>,
): Promise<OverrideResult> {
  return apiFetch<OverrideResult>('/sizing/validate-override', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
}

/** POST /sizing/serverless-estimate → { estimate } (peeler's 'estimate' exception). */
export function fetchServerlessEstimate(
  orgId: string,
  payload: { detection: DetectionResult; slo: { ttftSensitive: boolean; concurrency: number } },
): Promise<ServerlessEstimate> {
  return apiFetch<ServerlessEstimate>('/sizing/serverless-estimate', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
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
 * units the customer's own bill reconciles against). Peeler's 'quote'
 * singleton exception returns the inner object.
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

export function fetchMonthlyQuote(
  orgId: string,
  payload: {
    detection: DetectionResult
    volume: QuoteVolume
    overrides?: Record<string, unknown>
    plan?: string
  },
): Promise<MonthlyQuote> {
  return apiFetch<MonthlyQuote>('/sizing/quote', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
}
