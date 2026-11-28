import { apiFetch } from '@/lib/api'
import type { DetectionResult } from '@/types/api'

export type ServerlessEstimate = {
  estimatedTps: number
  ttftTier: 'standard' | 'low-latency'
  tokenPriceCnyPerMTokens: number
  status: 'ready' | 'queuing' | 'needs_attention' | 'undeployable'
  warnings: string[]
}

export type ServerlessDeployResponse = ServerlessEstimate & { deploymentId: string }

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
