// Resource module — serverless estimate/deploy (ADR-0041). React-free.
// POST /sizing/serverless-estimate answers id-less domain objects
// (openapi documents {success, estimate}; a bare estimate is tolerated too) —
// the fetcher digs exactly those two declared shapes via a local
// `w.estimate ?? w`. Nothing else is guessed.
//
// The metered sizing routes are GONE from the console: the deploy path is
// reserved-only (the buyer declares usage, the platform solves the machine)
// and the console never names a card.
import { apiFetch } from '@/lib/api'
import type { DetectionResult } from '@/types/api'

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
