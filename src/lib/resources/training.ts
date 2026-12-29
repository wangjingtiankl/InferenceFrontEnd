import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'
import type { TrainingJob } from '@/types/api'

export type TrainingLimits = components['schemas']['TrainingLimits']

export type TrainingQuoteView = components['schemas']['TrainingJobQuoteView']

export type TrainingQuoteInput = {
  baseModelId: string
  baseVersionId: string
  datasetId: string
  method: string
  hyperparameters?: Record<string, unknown>
}

export type TrainingJobDetail = { job: TrainingJob }

export const trainingKeys = {
  all: (orgId: string | null) => ['training', orgId] as const,
  jobs: (orgId: string | null) => ['training', orgId, 'jobs'] as const,
  jobsByProject: (projectId: string) =>
    (orgId: string | null) => ['training', orgId, 'jobs', 'project', projectId] as const,
  jobsFiltered: (state: string) => (orgId: string | null) => ['training', orgId, 'jobs', state] as const,
  stateTotal: (state: string) => (orgId: string | null) => ['training', orgId, 'jobs', 'stateTotal', state] as const,
  recent: (orgId: string | null) => ['training', orgId, 'recent'] as const,
  palette: (orgId: string | null) => ['training', orgId, 'palette'] as const,
  job: (jobId: string) => (orgId: string | null) => ['training', orgId, 'job', jobId] as const,
  limits: (orgId: string | null) => ['training', orgId, 'limits'] as const,
  quote: (input: TrainingQuoteInput | null) => (orgId: string | null) => ['training', orgId, 'quote', input] as const,
}

export type TrainingJobListPage = { jobs: TrainingJob[]; total: number }

export type TrainingJobCreateWire = { job: TrainingJob }
export type TrainingLimitsWire = { limits: TrainingLimits }

export function fetchTrainingJobs(
  orgId: string,
  params?: { state?: string; limit?: number | string; projectId?: string },
): Promise<TrainingJobListPage> {
  return apiFetch<TrainingJobListPage>('/training/jobs', { orgId, params })
}

export function fetchTrainingJob(orgId: string, jobId: string): Promise<TrainingJobDetail> {
  return apiFetch<TrainingJobDetail>(`/training/jobs/${jobId}`, { orgId })
}

export async function createTrainingJob(orgId: string, payload: Record<string, unknown>): Promise<TrainingJob> {
  return (await apiFetch<TrainingJobCreateWire>('/training/jobs', { method: 'POST', orgId, body: JSON.stringify({ orgId, ...payload }) })).job
}

export function cancelTrainingJob(orgId: string, jobId: string): Promise<unknown> {
  return apiFetch(`/training/jobs/${jobId}/cancel`, { method: 'POST', orgId, body: JSON.stringify({ orgId }) })
}

export function resumeTrainingJob(orgId: string, jobId: string): Promise<unknown> {
  return apiFetch(`/training/jobs/${jobId}/resume`, { method: 'POST', orgId, body: JSON.stringify({ orgId }) })
}

export async function fetchTrainingLimits(orgId: string): Promise<TrainingLimits> {
  return (await apiFetch<TrainingLimitsWire>('/training/limits', { orgId })).limits
}

export type TrainingQuoteWire = { quote: TrainingQuoteView }

export async function fetchTrainingQuote(orgId: string, input: TrainingQuoteInput): Promise<TrainingQuoteView> {
  return (await apiFetch<TrainingQuoteWire>('/training/quote', { method: 'POST', orgId, body: JSON.stringify({ orgId, ...input }) })).quote
}
