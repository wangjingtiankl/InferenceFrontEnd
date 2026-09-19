// Resource module — eval runs (/eval). React-free.
// Post-envelope wire shapes: list → { runs }; POST create → { run };
// GET /eval/runs/:id → { run, report } — the multi-part payload IS RunResponse,
// returned whole (the report sibling is part of the contract).
import { apiFetch } from '@/lib/api'
import type { EvalReport, EvalRun } from '@/types/api'

export type RunResponse = { run: EvalRun; report: EvalReport | null }

export const evalsKeys = {
  runs: ['eval-runs'] as unknown[],
  run: (runId: string) => ['eval-run', runId] as unknown[],
}

export async function fetchEvalRuns(orgId: string): Promise<EvalRun[]> {
  return (await apiFetch<{ runs: EvalRun[] }>('/eval/runs', { orgId })).runs
}

export function fetchEvalRun(orgId: string, runId: string): Promise<RunResponse> {
  return apiFetch<RunResponse>(`/eval/runs/${runId}`, { orgId })
}

export async function createEvalRun(orgId: string, payload: Record<string, unknown>): Promise<EvalRun> {
  return (await apiFetch<{ run: EvalRun }>('/eval/runs', { method: 'POST', orgId, body: JSON.stringify({ orgId, ...payload }) })).run
}

/**
 * GET /eval/runs/:runId/export → text/markdown attachment (issue 14 item 4).
 * apiFetch returns the raw text for non-JSON content; the page turns it into
 * a Blob download. Backend refuses non-completed runs with 409.
 */
export function exportEvalRun(orgId: string, runId: string): Promise<string> {
  return apiFetch<string>(`/eval/runs/${runId}/export`, { orgId })
}
