import { describe, expect, it } from 'vitest'
import type { EvalRun, TrainingJob } from '@/types/api'
import { deriveLatestEvalScenario, deriveProjectSummary, summarizeDeployments } from './projectSummary'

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
    expect(s.trainingQuotedCents).toBe(1200)
    expect(s.trainingMissing).toBe(0)
    expect(s.evalChargedCny).toBe(50)
    expect(s.evalMissing).toBe(0)
  })

  it('ignores failed and running jobs entirely', () => {
    const s = deriveProjectSummary(
      [job({ state: 'failed' }), job({ id: 'b', state: 'running' })],
      [run({ state: 'failed' })],
    )
    expect(s.trainingQuotedCents).toBeNull()
    expect(s.trainingCount).toBe(0)
    expect(s.evalChargedCny).toBeNull()
    expect(s.evalCount).toBe(0)
  })

  it('distinguishes prepaid windows from missing quotes without inventing a charge', () => {
    const s = deriveProjectSummary(
      [
        job({ id: 'a', quote: { priceCents: 900, chargedOn: 'reserved_window' } as never }),
        job({ id: 'b', quote: null }),
      ],
      [run({ chargedCny: null })],
    )
    expect(s.trainingQuotedCents).toBeNull()
    expect(s.trainingReserved).toBe(1)
    expect(s.trainingMissing).toBe(1)
    expect(s.evalChargedCny).toBeNull()
    expect(s.evalMissing).toBe(1)
  })

  it('keeps a partial known sum alongside the missing count', () => {
    const s = deriveProjectSummary(
      [job({ id: 'a' }), job({ id: 'b', quote: null })],
      [],
    )
    expect(s.trainingQuotedCents).toBe(500)
    expect(s.trainingMissing).toBe(1)
  })
})

describe('deriveLatestEvalScenario', () => {
  it('reports noOutput without a trained version', () => {
    expect(deriveLatestEvalScenario({ outputVersionId: null, runs: [run({})], winner: 'candidate' }).scenario).toBe('noOutput')
  })

  it('distinguishes no evals from old-version-only evals', () => {
    expect(deriveLatestEvalScenario({ outputVersionId: 'ver-out', runs: [], winner: null }).scenario).toBe('none')
    expect(
      deriveLatestEvalScenario({ outputVersionId: 'ver-out', runs: [run({ candidateVersionId: 'ver-old' })], winner: null }).scenario,
    ).toBe('oldOnly')
  })

  it('prefers an active run for the latest output', () => {
    const d = deriveLatestEvalScenario({
      outputVersionId: 'ver-out',
      runs: [run({ id: 'active-1', state: 'running' })],
      winner: null,
    })
    expect(d).toEqual({ scenario: 'inProgress', matchedRunId: 'active-1' })
  })

  it('maps the paired winner for the latest output', () => {
    expect(deriveLatestEvalScenario({ outputVersionId: 'ver-out', runs: [run({})], winner: 'candidate' })).toEqual({ scenario: 'candidateWin', matchedRunId: 'run-1' })
    expect(deriveLatestEvalScenario({ outputVersionId: 'ver-out', runs: [run({})], winner: 'base' }).scenario).toBe('baseWin')
    expect(deriveLatestEvalScenario({ outputVersionId: 'ver-out', runs: [run({})], winner: 'tie' }).scenario).toBe('tie')
  })

  it('is inconclusive when a matched run completed without a winner', () => {
    expect(deriveLatestEvalScenario({ outputVersionId: 'ver-out', runs: [run({})], winner: null }).scenario).toBe('inconclusive')
    expect(
      deriveLatestEvalScenario({ outputVersionId: 'ver-out', runs: [run({ baseVersionId: null })], winner: null }).scenario,
    ).toBe('inconclusive')
  })

  it('never borrows an old version result for the latest output', () => {
    const d = deriveLatestEvalScenario({
      outputVersionId: 'ver-out',
      runs: [run({ id: 'old-1', candidateVersionId: 'ver-old' })],
      winner: 'candidate',
    })
    expect(d.scenario).toBe('oldOnly')
    expect(d.matchedRunId).toBeNull()
  })
})

describe('summarizeDeployments', () => {
  it('counts ready and picks the latest state by creation time', () => {
    const s = summarizeDeployments([
      { id: 'd1', state: 'ready', createdAt: '2026-01-01T00:00:00Z' },
      { id: 'd2', state: 'failed', createdAt: '2026-01-03T00:00:00Z' },
    ] as never)
    expect(s).toEqual({ total: 2, ready: 1, latestState: 'failed', latestTermExpired: false })
  })

  it('handles the empty list', () => {
    expect(summarizeDeployments([])).toEqual({ total: 0, ready: 0, latestState: null, latestTermExpired: false })
  })

  it('does not count a ready deployment past its reserved term as ready', () => {
    const past = new Date(Date.now() - 1000).toISOString()
    const s = summarizeDeployments([
      { id: 'd1', state: 'ready', createdAt: '2026-01-01T00:00:00Z', billingMode: 'prepaid', reservedUntil: past, reservedDuration: 'day' },
    ] as never)
    expect(s.ready).toBe(0)
    expect(s.latestTermExpired).toBe(true)
  })

  it('counts metered ready deployments regardless of any reserved-until field', () => {
    const past = new Date(Date.now() - 1000).toISOString()
    const s = summarizeDeployments([
      { id: 'd1', state: 'ready', createdAt: '2026-01-01T00:00:00Z', billingMode: 'metered', reservedUntil: past },
    ] as never)
    expect(s.ready).toBe(1)
    expect(s.latestTermExpired).toBe(false)
  })
})
