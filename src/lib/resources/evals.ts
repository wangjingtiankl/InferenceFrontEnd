// Resource module — eval runs (/eval). React-free.
// Shapes: POST /eval/runs → { run } (peeled by the peeler's lone-key id fallback);
// GET /eval/runs/:id → { run, report } — deliberately NOT peeled further ('run' is not a
// singleton key: stripping it would hide the report sibling), so the fetcher keeps the
// RunResponse pair.
import { apiFetch } from '@/lib/api'
import type { EvalReport, EvalRun } from '@/types/api'

export type RunResponse = { run: EvalRun; report: EvalReport | null }

export const evalsKeys = {
  runs: ['eval-runs'] as unknown[],
  run: (runId: string) => ['eval-run', runId] as unknown[],
}

export function fetchEvalRuns(orgId: string): Promise<EvalRun[]> {
  return apiFetch<EvalRun[]>('/eval/runs', { orgId })
}

export function fetchEvalRun(orgId: string, runId: string): Promise<RunResponse> {
  return apiFetch<RunResponse>(`/eval/runs/${runId}`, { orgId })
}

export function createEvalRun(orgId: string, payload: Record<string, unknown>): Promise<EvalRun> {
  return apiFetch<EvalRun>('/eval/runs', { method: 'POST', orgId, body: JSON.stringify({ orgId, ...payload }) })
}
