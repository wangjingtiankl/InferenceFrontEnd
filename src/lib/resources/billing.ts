import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'
import type { EvalRunCharge, InferenceBillingLinesPage } from '@/types/api'
import type { CheckoutSession } from '@/lib/resources/contracts'

export type MeteredUsage = components['schemas']['MeteredUsage']
export type TrainingCostEstimate = components['schemas']['TrainingCostEstimate']

export type TrainingEstimateInput = {
  modelSizeB: number
  datasetRows: number
  method: string
  epochs: number
  quantization?: string | null
}

export type BillingUsageResponse = { usage: MeteredUsage }

export type EvalChargesWire = { charges: EvalRunCharge[] }
export type WalletTopupWire = { checkout: CheckoutSession }

export const billingKeys = {
  all: (orgId: string | null) => ['billing', orgId] as const,
  storage: (from: string, to: string) => (orgId: string | null) => ['billing', orgId, 'storage', from, to] as const,
  inferenceLines: (from: string, to: string, kind: string, deploymentId: string) => (orgId: string | null) =>
    ['billing', orgId, 'inference-lines', from, to, kind, deploymentId] as const,
  evalCharges: (orgId: string | null) => ['billing', orgId, 'eval-charges'] as const,
  trainingEstimate: (input: TrainingEstimateInput | null) => (orgId: string | null) =>
    ['billing', orgId, 'training-estimate', input] as const,
}

export function usageWindow(from: string, to: string): { startDate: string; endDate: string } {
  return {
    startDate: new Date(from + 'T00:00:00Z').toISOString(),
    endDate: new Date(to + 'T23:59:59.999Z').toISOString(),
  }
}

export function fetchStorageUsage(orgId: string, startDate: string, endDate: string): Promise<BillingUsageResponse> {
  return apiFetch<BillingUsageResponse>('/billing/storage/usage', { orgId, params: { startDate, endDate } })
}

export function fetchInferenceLines(
  orgId: string,
  params: {
    startDate?: string
    endDate?: string
    deploymentId?: string
    kind?: 'request' | 'occupancy_cycle'
    limit?: number
    cursor?: string
    snapshotTime?: string
  },
): Promise<InferenceBillingLinesPage> {
  return apiFetch<InferenceBillingLinesPage>('/billing/inference/lines', { orgId, params })
}

export async function fetchEvalCharges(orgId: string, params?: { limit?: number }): Promise<EvalRunCharge[]> {
  return (await apiFetch<EvalChargesWire>('/billing/eval/charges', { orgId, params })).charges
}

export async function fetchTrainingEstimate(
  orgId: string,
  payload: TrainingEstimateInput,
): Promise<TrainingCostEstimate> {
  const w = await apiFetch<TrainingCostEstimate & { estimate?: TrainingCostEstimate }>('/billing/training/estimate', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
  return w.estimate ?? w
}


export function createWalletTopup(
  orgId: string,
  input: { amountCents: number; successUrl: string; cancelUrl: string },
): Promise<{ checkout: CheckoutSession }> {
  return apiFetch<WalletTopupWire>('/billing/topup', {
    method: 'POST',
    orgId,
    body: JSON.stringify(input),
  })
}
