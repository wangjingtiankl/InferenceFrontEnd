import { describe, expect, it } from 'vitest'
import type { EvalRun, TrainingJob } from '@/types/api'
import { deriveProjectSummary, summarizeDeployments } from './projectSummary'

function job(patch: Partial<TrainingJob>): TrainingJob {
  return {
    id: 'job-1',
    orgId: 'org-1',
    baseModelId: 'mdl-1',
    baseVersionId: 'ver-base',
    datasetId: 'ds-1',
    method: 'lora',
    state: 'completed',
    spec: {},
    resume: { count: 0, limit: 3, resumedFrom: null },
    quote: { priceCents: 500, chargedOn: 'job_completion' },
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...patch,
  } as TrainingJob
}

function run(patch: Partial<EvalRun>): EvalRun {
  return {
    id: 'run-1',
    orgId: 'org-1',
    candidateVersionId: 'ver-out',
    baseVersionId: 'ver-base',
    datasetId: 'ds-2',
    scorer: { type: 'exact_match' },
    state: 'completed',
    examplesCount: 8,
    chargedCny: 30,
    createdAt: '2026-01-02T00:00:00Z',
    updatedAt: '2026-01-02T00:00:00Z',
    ...patch,
  } as EvalRun
}

describe('deriveProjectSummary', () => {
  it('settles completed job_completion quotes and sums charged evals', () => {
    const s = deriveProjectSummary(
      [job({ id: 'a' }), job({ id: 'b', quote: { priceCents: 700, chargedOn: 'job_completion' } as never })],
      [run({ id: 'r1' }), run({ id: 'r2', chargedCny: 20 })],
    )
    expect(s.trainingSettledCents).toBe(1200)
    expect(s.trainingMissing).toBe(0)
    expect(s.evalChargedCents).toBe(50)
    expect(s.evalMissing).toBe(0)
  })

  it('ignores failed and running jobs entirely', () => {
    const s = deriveProjectSummary(
      [job({ state: 'failed' }), job({ id: 'b', state: 'running' })],
      [run({ state: 'failed' })],
    )
    expect(s.trainingSettledCents).toBeNull()
    expect(s.trainingCount).toBe(0)
    expect(s.evalChargedCents).toBeNull()
    expect(s.evalCount).toBe(0)
  })

  it('counts reserved_window and quote-less completed jobs as missing, never zero', () => {
    const s = deriveProjectSummary(
      [
        job({ id: 'a', quote: { priceCents: 900, chargedOn: 'reserved_window' } as never }),
        job({ id: 'b', quote: null }),
      ],
      [run({ chargedCny: null })],
    )
    expect(s.trainingSettledCents).toBeNull()
    expect(s.trainingMissing).toBe(2)
    expect(s.evalChargedCents).toBeNull()
    expect(s.evalMissing).toBe(1)
  })

  it('keeps a partial known sum alongside the missing count', () => {
    const s = deriveProjectSummary(
      [job({ id: 'a' }), job({ id: 'b', quote: null })],
      [],
    )
    expect(s.trainingSettledCents).toBe(500)
    expect(s.trainingMissing).toBe(1)
  })
})

describe('summarizeDeployments', () => {
  it('counts ready and picks the latest state by creation time', () => {
    const s = summarizeDeployments([
      { id: 'd1', state: 'ready', createdAt: '2026-01-01T00:00:00Z' },
      { id: 'd2', state: 'failed', createdAt: '2026-01-03T00:00:00Z' },
    ] as never)
    expect(s).toEqual({ total: 2, ready: 1, latestState: 'failed' })
  })

  it('handles the empty list', () => {
    expect(summarizeDeployments([])).toEqual({ total: 0, ready: 0, latestState: null })
  })
})
