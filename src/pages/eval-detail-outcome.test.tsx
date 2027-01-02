import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/components/ui/toast'
import { flush, flushTask, makeQueryClient, resetOrg, seedOrg } from '@/test/testkit'
import type { EvalRun } from '@/types/api'
import { EvalDetail } from './EvalDetail'

const state = vi.hoisted(() => ({
  response: {} as Record<string, unknown>,
}))

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return { ...actual, useTranslation: () => ({ t: (k: string) => `«${k}»` }) }
})

vi.mock('@/lib/resources/evals', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/evals')>()
  return { ...actual, fetchEvalRun: vi.fn(async () => state.response) }
})

vi.mock('@/lib/resources/training', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/training')>()
  return { ...actual, fetchTrainingJobs: vi.fn(async () => ({ jobs: [], total: 0 })) }
})

vi.mock('@/lib/resources/models', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/models')>()
  return {
    ...actual,
    fetchModels: vi.fn(async () => ({ models: [{ id: 'model-1' }], total: 1 })),
    fetchModelVersions: vi.fn(async () => [
      { id: 'ver-cand', modelId: 'model-1', lifecycleState: 'available' },
      { id: 'ver-base', modelId: 'model-1', lifecycleState: 'available' },
    ]),
  }
})

function completedRun(projectId: string | null): EvalRun {
  return {
    id: 'run-1',
    orgId: 'org-1',
    candidateVersionId: 'ver-cand',
    baseVersionId: 'ver-base',
    mode: 'paired',
    datasetId: 'ds-1',
    state: 'completed',
    scorer: { type: 'exact_match', caseSensitive: false, trimWhitespace: true },
    examplesCount: 2,
    candidateSummary: null,
    baseSummary: null,
    reportUri: null,
    error: null,
    errorCode: null,
    projectId,
    resolutionTierId: null,
    quote: null,
    chargedCny: 0.002,
    createdAt: '2026-12-02T00:00:00.000Z',
    updatedAt: '2026-12-02T00:00:00.000Z',
  }
}

function leg(versionId: string, scores: Array<number | null>) {
  const passed = scores.filter((s) => s === 1).length
  return {
    versionId,
    summary: {
      passedCount: passed,
      totalCount: scores.length,
      passRate: scores.length > 0 ? passed / scores.length : 0,
      avgScore: scores.length > 0 ? passed / scores.length : 0,
      chargedCny: 0.001,
    },
    examples: scores.map((score, index) => ({
      index,
      input: `q${index}`,
      expected: `a${index}`,
      actual: score === 1 ? `a${index}` : `x${index}`,
      score,
      detail: '',
    })),
  }
}

function response(
  candidateScores: Array<number | null>,
  baseScores: Array<number | null>,
  winner: 'candidate' | 'base' | 'tie',
  projectId: string | null = null,
) {
  const avg = (scores: Array<number | null>) => {
    const present = scores.filter((s) => s !== null)
    return present.length > 0 ? present.reduce((sum, s) => sum + (s ?? 0), 0) / present.length : 0
  }
  const candAvg = avg(candidateScores)
  const baseAvg = avg(baseScores)
  return {
    run: completedRun(projectId),
    report: {
      runId: 'run-1',
      datasetId: 'ds-1',
      mode: 'paired',
      scorer: { type: 'exact_match', caseSensitive: false, trimWhitespace: true },
      candidate: leg('ver-cand', candidateScores),
      base: leg('ver-base', baseScores),
      comparison: { candidateAvgScore: candAvg, baseAvgScore: baseAvg, delta: candAvg - baseAvg, winner },
    },
    settledLegs: null,
  }
}

async function renderDetail(): Promise<{ root: { unmount: () => void }; container: HTMLElement }> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/eval/run-1']}>
          <Routes>
            <Route path="/eval/:runId" element={<EvalDetail />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
  await act(async () => {
    root.render(tree)
  })
  await flush()
  await flushTask()
  await flush()
  return { root, container }
}

function buttonByKeyText(container: HTMLElement, key: string): HTMLButtonElement | undefined {
  return [...container.querySelectorAll('button')].find((b) => (b.textContent ?? '').includes(key))
}

describe('EvalDetail — outcome guidance branches', () => {
  beforeEach(() => {
    seedOrg()
  })

  afterEach(() => {
    resetOrg()
    document.body.innerHTML = ''
  })

  it('base win offers regressed review and retrain link', async () => {
    state.response = response([1, 0], [1, 1], 'base')
    const { root, container } = await renderDetail()
    expect(container.textContent).toContain('«eval.outcome.base»')
    expect(container.textContent).not.toContain('«eval.report.winner.base»')
    expect(container.textContent).toContain('«eval.outcome.improveTraining»')
    const review = buttonByKeyText(container, '«eval.outcome.reviewRegressed»')
    expect(review).toBeTruthy()
    await act(async () => {
      review?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    })
    await flush()
    expect(container.textContent).toContain('q1')
    expect(container.textContent).not.toContain('q0')
    await act(async () => {
      root.unmount()
    })
  })

  it('pairs by question index when the base missed a prompt and keeps the project on retrain', async () => {
    const result = response([1, 0], [1, 1], 'base', 'p+9')
    result.report.base.examples.shift()
    state.response = result
    const { root, container } = await renderDetail()
    expect(container.querySelector('a[href^="/training?"]')?.getAttribute('href')).toBe('/training?new=1&projectId=p%2B9')
    const review = buttonByKeyText(container, '«eval.outcome.reviewRegressed»')
    expect(review).toBeTruthy()
    await act(async () => review?.click())
    expect(container.textContent).toContain('q1')
    expect(container.textContent).not.toContain('q0')
    await act(async () => root.unmount())
  })

  it('tie declares a draw with review and rerun, and no deploy-winner link', async () => {
    state.response = response([1, 0], [0, 1], 'tie')
    const { root, container } = await renderDetail()
    expect(container.textContent).toContain('«eval.outcome.tie»')
    expect(container.textContent).not.toContain('«eval.outcome.none»')
    expect(buttonByKeyText(container, '«eval.detail.rerun»')).toBeTruthy()
    expect(buttonByKeyText(container, '«eval.outcome.reviewRegressed»')).toBeTruthy()
    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '')
    expect(hrefs.some((h) => h.startsWith('/deployments?'))).toBe(false)
    await act(async () => {
      root.unmount()
    })
  })

  it('single mode declares no winner and shows no deploy-winner link', async () => {
    const base = response([1], [0], 'candidate')
    state.response = {
      run: { ...(base.run as Record<string, unknown>), mode: 'single', candidateVersionId: 'ver-cand', baseVersionId: null },
      report: {
        runId: 'run-1',
        datasetId: 'ds-1',
        mode: 'single',
        scorer: { type: 'exact_match', caseSensitive: false, trimWhitespace: true },
        candidate: leg('ver-cand', [1]),
        passRateStats: { n: 1, requestedExamples: 1, passedCount: 1, interval: [0.2, 1], measurement: '' },
      },
      settledLegs: null,
    }
    const { root, container } = await renderDetail()
    expect(container.textContent).toContain('«eval.outcome.single»')
    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '')
    expect(hrefs.some((h) => h.startsWith('/deployments?'))).toBe(false)
    await act(async () => {
      root.unmount()
    })
  })

  it('base win links deployment to the BASE version', async () => {
    state.response = response([0], [1], 'base', 'proj-9')
    const { root, container } = await renderDetail()
    const href = [...container.querySelectorAll('a')]
      .map((a) => a.getAttribute('href') ?? '')
      .find((h) => h.startsWith('/deployments?'))
    expect(href).toContain('versionId=ver-base')
    expect(href).toContain('projectId=proj-9')
    await act(async () => {
      root.unmount()
    })
  })

  it('no usable paired examples offers rerun', async () => {
    state.response = response([0, 0], [], 'tie')
    const { root, container } = await renderDetail()
    expect(container.textContent).toContain('«eval.outcome.none»')
    expect(buttonByKeyText(container, '«eval.detail.rerun»')).toBeTruthy()
    await act(async () => {
      root.unmount()
    })
  })

  it('distinguishes an inconclusive test from equal scores and keeps the report in its project', async () => {
    const result = response([1, 0], [0, 0], 'tie', 'p+9')
    Object.assign(result.report.comparison, { stats: { significant: false, requestedExamples: 3, measurement: 'paired test' } })
    state.response = result
    const { root, container } = await renderDetail()
    expect(container.textContent).toContain('«eval.outcome.uncertain»')
    expect(container.textContent).toContain('«eval.outcome.partial»')
    expect(container.querySelector('a[href="/projects/p%2B9"]')).toBeTruthy()
    expect(container.querySelector('a[href^="/deployments?"]')).toBeNull()
    await act(async () => { root.unmount() })
  })

  it('does not recommend deploying a legacy winner without any matching questions', async () => {
    const result = response([1], [0], 'candidate')
    result.report.base.examples[0]!.index = 2
    state.response = result
    const { root, container } = await renderDetail()
    expect(container.textContent).toContain('«eval.outcome.insufficient»')
    expect(container.querySelector('a[href^="/deployments?"]')).toBeNull()
    await act(async () => { root.unmount() })
  })
  it('candidate win with regressions offers regressed review', async () => {
    state.response = response([1, 1, 0], [0, 0, 1], 'candidate')
    const { root, container } = await renderDetail()
    expect(container.textContent).toContain('«eval.outcome.candidate»')
    expect(buttonByKeyText(container, '«eval.outcome.reviewRegressed»')).toBeTruthy()
    await act(async () => {
      root.unmount()
    })
  })

  it('winner link carries the run project when present', async () => {
    state.response = response([1], [0], 'candidate', 'proj-9')
    const { root, container } = await renderDetail()
    const href = [...container.querySelectorAll('a')]
      .map((a) => a.getAttribute('href') ?? '')
      .find((h) => h.startsWith('/deployments?'))
    expect(href).toContain('versionId=ver-cand')
    expect(href).toContain('projectId=proj-9')
    await act(async () => {
      root.unmount()
    })
  })
})
