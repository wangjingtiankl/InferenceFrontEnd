import { apiFetch } from '@/lib/api'
import type { EvalReport, EvalRun, EvalSettledLeg } from '@/types/api'

export type RunResponse = { run: EvalRun; report: EvalReport | null; settledLegs: EvalSettledLeg[] | null }

export type EvalRunListPage = { runs: EvalRun[]; total: number }

export type EvalRunCreateWire = { run: EvalRun }

export const evalsKeys = {
  all: (orgId: string | null) => ['evals', orgId] as const,
  runs: (orgId: string | null) => ['evals', orgId, 'runs'] as const,
  runsByProject: (projectId: string) =>
    (orgId: string | null) => ['evals', orgId, 'runs', 'project', projectId] as const,
  run: (runId: string) => (orgId: string | null) => ['evals', orgId, 'run', runId] as const,
}

export function fetchEvalRuns(
  orgId: string,
  params?: { limit?: number | string; projectId?: string },
): Promise<EvalRunListPage> {
  return apiFetch<EvalRunListPage>('/eval/runs', { orgId, params })
}

export function fetchEvalRun(orgId: string, runId: string): Promise<RunResponse> {
  return apiFetch<RunResponse>(`/eval/runs/${runId}`, { orgId })
}

export async function createEvalRun(orgId: string, payload: Record<string, unknown>): Promise<EvalRun> {
  return (await apiFetch<EvalRunCreateWire>('/eval/runs', { method: 'POST', orgId, body: JSON.stringify({ orgId, ...payload }) })).run
}

export function exportEvalRun(orgId: string, runId: string): Promise<string> {
  return apiFetch<string>(`/eval/runs/${runId}/export`, { orgId })
}
