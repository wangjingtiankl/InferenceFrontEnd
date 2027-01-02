import { apiFetch } from '@/lib/api'
import type { DedicatedProfilePublicSummary, DeploymentPlan, DetectionResult, GpuCatalog } from '@/types/api'

export type ServerlessEstimate = {
  estimatedTps: number
  ttftTier: 'standard' | 'low-latency'
  tokenPriceCnyPerMTokens: number
  status: 'ready' | 'queuing' | 'needs_attention' | 'undeployable'
  warnings: string[]
  dedicated?: DedicatedProfilePublicSummary
}

export type ServerlessDeployResponse = ServerlessEstimate & { deploymentId: string }

export type GpuCatalogWire = { catalog: GpuCatalog }

export type SizingPlanWire = { plan: DeploymentPlan }

export type SizingOverrides = {
  gpuType?: string
  gpuCount?: number
  tensorParallelSize?: number
  gpuMemoryUtilization?: number
  maxModelLen?: number
  maxNumBatchedTokens?: number
  maxNumSeqs?: number
  quantization?: string
  kvDtype?: 'auto' | 'fp8'
  extra?: Record<string, unknown>
}

export type SizingPlanPayload = {
  versionId?: string
  detection: DetectionResult
  gpuCatalog: GpuCatalog
  overrides?: SizingOverrides
  slo?: { ttftSensitive?: boolean; concurrency?: number }
}

export type ServerlessOverrides = {
  quantization?: string
  kvDtype?: 'auto' | 'fp8'
  maxModelLen?: number
  maxNumSeqs?: number
  maxNumBatchedTokens?: number
}

export const sizingKeys = {
  gpuCatalog: (orgId: string | null) => ['sizing', orgId, 'gpu-catalog'] as const,
  plan: (versionId: string) => (orgId: string | null) => ['sizing', orgId, 'plan', versionId] as const,
}

export async function fetchGpuCatalog(orgId: string): Promise<GpuCatalog> {
  return (await apiFetch<GpuCatalogWire>('/gpu/catalog', { orgId })).catalog
}

export async function computeSizingPlan(orgId: string, payload: SizingPlanPayload): Promise<DeploymentPlan> {
  return (
    await apiFetch<SizingPlanWire>('/sizing/plan', {
      method: 'POST',
      orgId,
      body: JSON.stringify(payload),
    })
  ).plan
}

export async function fetchServerlessEstimate(
  orgId: string,
  payload: { detection: DetectionResult; slo: { ttftSensitive: boolean; concurrency: number }; versionId?: string },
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
  payload: {
    modelId: string
    versionId: string
    name?: string
    slo: { ttftSensitive: boolean; concurrency: number }
    overrides?: ServerlessOverrides
  },
): Promise<ServerlessDeployResponse> {
  return apiFetch<ServerlessDeployResponse>('/deployments/serverless', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
}
