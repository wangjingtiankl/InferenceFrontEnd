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
  trainingJobs: [] as Array<Record<string, unknown>>,
  trainingFails: false,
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
  return {
    ...actual,
    fetchTrainingJobs: vi.fn(async () => {
      if (state.trainingFails) throw new Error('boom')
      return { jobs: state.trainingJobs, total: state.trainingJobs.length }
    }),
  }
})

vi.mock('@/lib/resources/models', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/models')>()
  return {
    ...actual,
    fetchModels: vi.fn(async () => ({ models: [{ id: 'model-1', name: 'Demo Model', defaultVersionId: 'ver-cand' }], total: 1 })),
    fetchModelVersions: vi.fn(async () => [
      { id: 'ver-cand', modelId: 'model-1', lifecycleState: 'available', versionNumber: 2 },
      { id: 'ver-base', modelId: 'model-1', lifecycleState: 'available', versionNumber: 1 },
    ]),
  }
})

function completedRun(): EvalRun {
  return {
    id: 'run-1',
    orgId: 'org-1',
    candidateVersionId: 'ver-cand',
    baseVersionId: 'ver-base',
    mode: 'paired',
    datasetId: 'ds-1',
    state: 'completed',
    scorer: { type: 'exact_match', caseSensitive: false, trimWhitespace: true },
    examplesCount: 3,
    candidateSummary: null,
    baseSummary: null,
    reportUri: null,
    error: null,
    errorCode: null,
    projectId: null,
    resolutionTierId: null,
    quote: null,
    chargedCny: 0.002,
    createdAt: '2026-12-02T00:00:00.000Z',
    updatedAt: '2026-12-02T00:00:00.000Z',
  }
}

function leg(versionId: string, scores: number[]) {
  const passed = scores.filter((s) => s === 1).length
  return {
    versionId,
    summary: { passedCount: passed, totalCount: scores.length, passRate: passed / scores.length, avgScore: passed / scores.length, chargedCny: 0.001 },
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

function response() {
  return {
    run: completedRun(),
    report: {
      runId: 'run-1',
      datasetId: 'ds-1',
      mode: 'paired',
      scorer: { type: 'exact_match', caseSensitive: false, trimWhitespace: true },
      candidate: leg('ver-cand', [1, 1, 0]),
      base: leg('ver-base', [0, 0, 1]),
      comparison: { candidateAvgScore: 2 / 3, baseAvgScore: 1 / 3, delta: 1 / 3, winner: 'candidate' },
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

describe('EvalDetail — acceptance conclusion', () => {
  beforeEach(() => {
    seedOrg()
    state.response = response()
  })

  afterEach(() => {
    resetOrg()
    document.body.innerHTML = ''
    state.trainingJobs = []
    state.trainingFails = false
  })

  it('unknown overlap (training history unavailable) is not treated as independent: no acceptance, no deploy link', async () => {
    state.trainingFails = true
    const { root, container } = await renderDetail()

    expect(container.textContent).toContain('«eval.acceptance.unknown»')
    expect(container.textContent).toContain('«eval.outcome.fitOnlyNote»')
    expect(container.textContent).not.toContain('«eval.verdict.headline.candidate»')
    expect(container.textContent).not.toContain('«eval.outcome.candidate»')
    expect(container.textContent).not.toContain('«eval.acceptance.reviewBeforeAccept»')
    expect(container.textContent).not.toContain('«eval.acceptance.fitOnly»')
    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '')
    expect(hrefs.some((h) => h.startsWith('/deployments?'))).toBe(false)
    await act(async () => {
      root.unmount()
    })
  })

  it('overlap report leads with fit-only acceptance, offers independent retest of both versions, and no deploy link', async () => {
    state.trainingJobs = [{ id: 'job-1', outputVersionId: 'ver-cand', baseVersionId: 'ver-base', datasetId: 'ds-1' }]
    const { root, container } = await renderDetail()

    expect(container.textContent).toContain('«eval.acceptance.fitOnly»')
    expect(container.textContent).toContain('«eval.outcome.fitOnlyNote»')
    expect(container.textContent).not.toContain('«eval.verdict.headline.candidate»')
    expect(container.textContent).not.toContain('«eval.outcome.candidate»')
    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '')
    expect(hrefs.some((h) => h.startsWith('/deployments?'))).toBe(false)
    const retest = hrefs.find((h) => h.startsWith('/eval?'))
    expect(retest).toBeDefined()
    expect(retest).toContain('candidateVersionId=ver-cand')
    expect(retest).toContain('baseVersionId=ver-base')
    expect(retest).not.toContain('datasetId=')
    expect(retest).not.toContain('retry=')
    await act(async () => {
      root.unmount()
    })
  })

  it('independent report leads with review-before-accept, keeps regressed review and the manual deploy link', async () => {
    state.trainingJobs = [{ id: 'job-1', outputVersionId: 'ver-cand', baseVersionId: 'ver-base', datasetId: 'ds-other' }]
    const { root, container } = await renderDetail()

    expect(container.textContent).toContain('«eval.acceptance.reviewBeforeAccept»')
    const review = [...container.querySelectorAll('button')].find((b) => (b.textContent ?? '').includes('«eval.outcome.reviewRegressed»'))
    expect(review).toBeTruthy()
    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '')
    expect(hrefs.some((h) => h.startsWith('/deployments?') && h.includes('versionId=ver-cand'))).toBe(true)
    await act(async () => {
      root.unmount()
    })
  })

  it('a business-unacceptable mark replaces the win conclusion with a hold; clearing it restores review', async () => {
    state.trainingJobs = [{ id: 'job-1', outputVersionId: 'ver-cand', baseVersionId: 'ver-base', datasetId: 'ds-other' }]
    localStorage.setItem('togence:review:org-1:run-1', JSON.stringify({ 2: 'critical' }))
    const held = await renderDetail()

    expect(held.container.textContent).toContain('«eval.acceptance.businessHold»')
    expect(held.container.textContent).not.toContain('«eval.acceptance.reviewBeforeAccept»')
    expect(held.container.textContent).not.toContain('«eval.verdict.headline.candidate»')
    expect(held.container.textContent).not.toContain('«eval.outcome.candidate»')
    expect(held.container.textContent).toContain('«eval.outcome.reviewRegressed»')
    const heldHrefs = [...held.container.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '')
    expect(heldHrefs.some((h) => h.startsWith('/deployments?') && h.includes('versionId=ver-cand'))).toBe(true)
    await act(async () => {
      held.root.unmount()
    })

    localStorage.removeItem('togence:review:org-1:run-1')
    const restored = await renderDetail()
    expect(restored.container.textContent).toContain('«eval.acceptance.reviewBeforeAccept»')
    expect(restored.container.textContent).not.toContain('«eval.acceptance.businessHold»')
    await act(async () => {
      restored.root.unmount()
    })
  })

  it('a business-unacceptable mark never loosens the stricter overlap restriction', async () => {
    state.trainingJobs = [{ id: 'job-1', outputVersionId: 'ver-cand', baseVersionId: 'ver-base', datasetId: 'ds-1' }]
    localStorage.setItem('togence:review:org-1:run-1', JSON.stringify({ 2: 'critical' }))
    const { root, container } = await renderDetail()

    expect(container.textContent).toContain('«eval.acceptance.fitOnly»')
    expect(container.textContent).not.toContain('«eval.acceptance.businessHold»')
    await act(async () => {
      root.unmount()
    })
  })
})
