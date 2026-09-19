// Resource module — training lifecycle (/training). React-free.
// Post-envelope wire shapes: list → { jobs }; detail → { job, progress, status }
// (multi-part payload — the fetcher returns it whole so the page's raw viewer
// keeps every sibling); cancel/resume → { job }.
import { apiFetch } from '@/lib/api'
import type { TrainingJob, TrainingState } from '@/types/api'

/** GET /training/jobs/:id data payload — the job row plus its live siblings
 *  (frontend-contract §7.4 "GET job returns progress+status"). The mock also
 *  inlines progress/progressPercent onto the job row itself; siblings stay
 *  optional because the wire contract doesn't guarantee either. */
export type TrainingJobDetail = {
  job: TrainingJob & { progress?: Record<string, unknown> | null; progressPercent?: number | null }
  progress?: Record<string, unknown> | null
  status?: { state?: TrainingState; elapsedSeconds?: number } | null
}

export const trainingKeys = {
  jobs: ['training-jobs'] as unknown[],
  recent: ['training-recent'] as unknown[],
  palette: ['palette-training'] as unknown[],
  /** Detail key — org is appended last by useOrgQuery. */
  job: (jobId: string) => ['training-job', jobId] as unknown[],
  /** Legacy filtered-list key: the filter element comes AFTER the org slot — builder form. */
  jobsFiltered: (state: string) => (orgId: string | null) => ['training-jobs', orgId, state] as unknown[],
}

export async function fetchTrainingJobs(
  orgId: string,
  params?: { state?: string; limit?: number | string },
): Promise<TrainingJob[]> {
  const w = await apiFetch<{ jobs: TrainingJob[] }>('/training/jobs', { orgId, params })
  return w.jobs
}

export function fetchTrainingJob(orgId: string, jobId: string): Promise<TrainingJobDetail> {
  return apiFetch<TrainingJobDetail>(`/training/jobs/${jobId}`, { orgId })
}

export async function createTrainingJob(orgId: string, payload: Record<string, unknown>): Promise<TrainingJob> {
  return (await apiFetch<{ job: TrainingJob }>('/training/jobs', { method: 'POST', orgId, body: JSON.stringify({ orgId, ...payload }) })).job
}

export function cancelTrainingJob(orgId: string, jobId: string): Promise<unknown> {
  return apiFetch(`/training/jobs/${jobId}/cancel`, { method: 'POST', orgId, body: JSON.stringify({ orgId }) })
}

export function resumeTrainingJob(orgId: string, jobId: string): Promise<unknown> {
  return apiFetch(`/training/jobs/${jobId}/resume`, { method: 'POST', orgId, body: JSON.stringify({ orgId }) })
}
