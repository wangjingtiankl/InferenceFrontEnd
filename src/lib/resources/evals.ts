import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'
import type { EvalReport, EvalRun, EvalSettledLeg } from '@/types/api'

export type RunResponse = { run: EvalRun; report: EvalReport | null; settledLegs: EvalSettledLeg[] | null }

export type EvalRunListPage = { runs: EvalRun[]; total: number }

export type EvalRunCreateWire = { run: EvalRun }

export type EvalTierView = components['schemas']['EvalTierView']

export type EvalQuoteView = components['schemas']['EvalQuote']

export type EvalQuoteInput = components['schemas']['CreateEvalRunInput'] & { resolutionTierId: string }

export type EvalTiersWire = { tiers: EvalTierView[] }

export type EvalQuoteWire = { quote: EvalQuoteView }

export const evalsKeys = {
  all: (orgId: string | null) => ['evals', orgId] as const,
  runs: (orgId: string | null) => ['evals', orgId, 'runs'] as const,
  runsByProject: (projectId: string) =>
    (orgId: string | null) => ['evals', orgId, 'runs', 'project', projectId] as const,
  run: (runId: string) => (orgId: string | null) => ['evals', orgId, 'run', runId] as const,
  tiers: (orgId: string | null) => ['evals', orgId, 'tiers'] as const,
  quote: (input: EvalQuoteInput | null) => (orgId: string | null) => ['evals', orgId, 'quote', input] as const,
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

export function fetchEvalTiers(orgId: string): Promise<EvalTierView[]> {
  return apiFetch<EvalTiersWire>('/eval/tiers', { orgId }).then((w) => w.tiers)
}

export async function fetchEvalQuote(orgId: string, input: EvalQuoteInput): Promise<EvalQuoteView> {
  return (await apiFetch<EvalQuoteWire>('/eval/quote', { method: 'POST', orgId, body: JSON.stringify(input) })).quote
}

export function exportEvalRun(
  orgId: string,
  runId: string,
  params?: { includeExamples?: boolean; onlyFailures?: boolean; fields?: string },
): Promise<string> {
  return apiFetch<string>(`/eval/runs/${runId}/export`, {
    orgId,
    params: params
      ? {
          ...(params.includeExamples !== undefined ? { includeExamples: String(params.includeExamples) } : {}),
          ...(params.onlyFailures !== undefined ? { onlyFailures: String(params.onlyFailures) } : {}),
          ...(params.fields ? { fields: params.fields } : {}),
        }
      : undefined,
  })
}
