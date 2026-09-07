// Resource module — training lifecycle (/training). React-free.
// Shapes: list → { jobs }; detail → { job, progress, status } (peeler's 'job' singleton
// returns the job row; progress/status siblings are dropped — identical to the pre-C3
// peeled behavior); cancel/resume → { job }.
import { apiFetch } from '@/lib/api'
import type { TrainingJob } from '@/types/api'

export const trainingKeys = {
  jobs: ['training-jobs'] as unknown[],
  recent: ['training-recent'] as unknown[],
  palette: ['palette-training'] as unknown[],
  /** Detail key — org is appended last by useOrgQuery. */
  job: (jobId: string) => ['training-job', jobId] as unknown[],
  /** Legacy filtered-list key: the filter element comes AFTER the org slot — builder form. */
  jobsFiltered: (state: string) => (orgId: string | null) => ['training-jobs', orgId, state] as unknown[],
}

export function fetchTrainingJobs(
  orgId: string,
  params?: { state?: string; limit?: number | string },
): Promise<TrainingJob[]> {
  return apiFetch<TrainingJob[]>('/training/jobs', { orgId, params })
}

export function fetchTrainingJob(orgId: string, jobId: string): Promise<TrainingJob> {
  return apiFetch<TrainingJob>(`/training/jobs/${jobId}`, { orgId })
}

export function createTrainingJob(orgId: string, payload: Record<string, unknown>): Promise<TrainingJob> {
  return apiFetch<TrainingJob>('/training/jobs', { method: 'POST', orgId, body: JSON.stringify({ orgId, ...payload }) })
}

export function cancelTrainingJob(orgId: string, jobId: string): Promise<unknown> {
  return apiFetch(`/training/jobs/${jobId}/cancel`, { method: 'POST', orgId, body: JSON.stringify({ orgId }) })
}

export function resumeTrainingJob(orgId: string, jobId: string): Promise<unknown> {
  return apiFetch(`/training/jobs/${jobId}/resume`, { method: 'POST', orgId, body: JSON.stringify({ orgId }) })
}
