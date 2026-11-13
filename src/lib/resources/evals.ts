// Resource module — eval runs (/eval). React-free.
// Post-envelope wire shapes: list → { runs; total } (total = full org-scoped
// count, NOT capped by limit); POST create → { run };
// GET /eval/runs/:id → { run, report, settledLegs } — the multi-part payload IS
// RunResponse, returned whole (the report and the settled legs are part of the
// contract).
import { apiFetch } from '@/lib/api'
import type { EvalReport, EvalRun, EvalSettledLeg } from '@/types/api'

// `settledLegs` is NULL when the run's price was not leg-level (a run that
// bought a resolution tier is charged once, for the run); an empty array means
// no leg had drawn yet.
export type RunResponse = { run: EvalRun; report: EvalReport | null; settledLegs: EvalSettledLeg[] | null }

/** Peeled shape of GET /eval/runs — the list page as served: rows + org total. */
export type EvalRunListPage = { runs: EvalRun[]; total: number }

/**
 * The wire WRAPPER of the create answer — declared here (not inline at the call
 * site) so the wire contract can be checked against the backend's openapi.yaml:
 * a renamed wrapper key breaks the build instead of reaching the screen as an
 * undefined read. See src/types/wire-contract.ts.
 */
export type EvalRunCreateWire = { run: EvalRun }

// Key contract: [domain, orgId, leaf, ...params] — see OrgQueryKey in @/lib/queries.
export const evalsKeys = {
  all: (orgId: string | null) => ['evals', orgId] as const,
  runs: (orgId: string | null) => ['evals', orgId, 'runs'] as const,
  run: (runId: string) => (orgId: string | null) => ['evals', orgId, 'run', runId] as const,
}

export function fetchEvalRuns(orgId: string): Promise<EvalRunListPage> {
  return apiFetch<EvalRunListPage>('/eval/runs', { orgId })
}

export function fetchEvalRun(orgId: string, runId: string): Promise<RunResponse> {
  return apiFetch<RunResponse>(`/eval/runs/${runId}`, { orgId })
}

export async function createEvalRun(orgId: string, payload: Record<string, unknown>): Promise<EvalRun> {
  return (await apiFetch<EvalRunCreateWire>('/eval/runs', { method: 'POST', orgId, body: JSON.stringify({ orgId, ...payload }) })).run
}

/**
 * GET /eval/runs/:runId/export → text/markdown attachment (issue 14 item 4).
 * apiFetch returns the raw text for non-JSON content; the page turns it into
 * a Blob download. Backend refuses non-completed runs with 409.
 */
export function exportEvalRun(orgId: string, runId: string): Promise<string> {
  return apiFetch<string>(`/eval/runs/${runId}/export`, { orgId })
}
