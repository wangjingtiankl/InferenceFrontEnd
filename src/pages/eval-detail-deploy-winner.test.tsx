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
  models: [] as Array<Record<string, unknown>>,
  versionsByModel: {} as Record<string, Array<Record<string, unknown>>>,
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
    fetchModels: vi.fn(async () => ({ models: state.models, total: state.models.length })),
    fetchModelVersions: vi.fn(async (_orgId: string, modelId: string) => state.versionsByModel[modelId] ?? []),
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
    examplesCount: 1,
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

function leg(versionId: string, passed: boolean) {
  return {
    versionId,
    summary: { passedCount: passed ? 1 : 0, totalCount: 1, passRate: passed ? 1 : 0, avgScore: passed ? 1 : 0, chargedCny: 0.001 },
    examples: [{ index: 0, input: 'q', expected: 'a', actual: passed ? 'a' : 'x', score: passed ? 1 : 0, detail: '' }],
  }
}

function completedResponse(winner: 'candidate' | 'base') {
  return {
    run: completedRun(),
    report: {
      runId: 'run-1',
      datasetId: 'ds-1',
      mode: 'paired',
      scorer: { type: 'exact_match', caseSensitive: false, trimWhitespace: true },
      candidate: leg('ver-cand', true),
      base: leg('ver-base', false),
      comparison: { candidateAvgScore: 1, baseAvgScore: 0, delta: 1, winner },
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

function deployHref(container: HTMLElement): string | undefined {
  return [...container.querySelectorAll('a')]
    .map((a) => a.getAttribute('href') ?? '')
    .find((href) => href.startsWith('/deployments?'))
}

describe('EvalDetail — deploy the winning version hands the wizard both ids', () => {
  beforeEach(() => {
    seedOrg()
    state.models = [{ id: 'model-1', defaultVersionId: 'ver-other' }]
    state.versionsByModel = {
      'model-1': [
        { id: 'ver-cand', modelId: 'model-1', lifecycleState: 'available' },
        { id: 'ver-base', modelId: 'model-1', lifecycleState: 'available' },
      ],
    }
    state.response = completedResponse('candidate')
  })

  afterEach(() => {
    resetOrg()
    document.body.innerHTML = ''
  })

  it('candidate winner links with modelId and versionId', async () => {
    const { root, container } = await renderDetail()
    expect(deployHref(container)).toBe('/deployments?modelId=model-1&versionId=ver-cand')
    await act(async () => {
      root.unmount()
    })
  })

  it('base winner links with the base version and its modelId', async () => {
    state.response = completedResponse('base')
    const { root, container } = await renderDetail()
    expect(deployHref(container)).toBe('/deployments?modelId=model-1&versionId=ver-base')
    await act(async () => {
      root.unmount()
    })
  })

  it('falls back to versionId only when the owning model cannot be resolved', async () => {
    state.versionsByModel = { 'model-1': [] }
    const { root, container } = await renderDetail()
    expect(deployHref(container)).toBe('/deployments?versionId=ver-cand')
    await act(async () => {
      root.unmount()
    })
  })
})
