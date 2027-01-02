import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { flush, flushTask, makeQueryClient, resetOrg, seedOrg } from '@/test/testkit'
import type { EvalRun } from '@/types/api'
import { Eval } from './Eval'

const mocks = vi.hoisted(() => ({ fetchEvalRuns: vi.fn(), fetchModels: vi.fn(), fetchModelVersions: vi.fn() }))

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string, opts?: Record<string, unknown>) => {
        const extra = opts ? Object.values(opts).filter((v) => typeof v === 'string').join(' ') : ''
        return extra ? `«${key}» ${extra}` : `«${key}»`
      },
    }),
  }
})

vi.mock('@/lib/resources/evals', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/evals')>()
  return { ...actual, fetchEvalRuns: mocks.fetchEvalRuns }
})

vi.mock('@/lib/resources/models', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/models')>()
  return { ...actual, fetchModels: mocks.fetchModels, fetchModelVersions: mocks.fetchModelVersions }
})

vi.mock('./eval/useEvalCreate', () => ({
  useEvalCreate: () => ({ formOpen: false, setFormOpen: () => {}, openForm: () => {} }),
}))

vi.mock('./eval/EvalCreatePanel', () => ({ EvalCreatePanel: () => null }))

function failedRun(overrides: Partial<EvalRun> = {}): EvalRun {
  return {
    id: 'run-1',
    orgId: 'org-1',
    candidateVersionId: 'ver-candidate',
    baseVersionId: 'ver-base',
    mode: 'paired',
    datasetId: 'ds-1',
    state: 'failed',
    scorer: { type: 'exact_match', caseSensitive: false, trimWhitespace: true },
    examplesCount: 8,
    candidateSummary: null,
    baseSummary: null,
    reportUri: null,
    error: 'Eval leg base (run run-1) hit the 1024-token output cap on 3 of 8 answers',
    errorCode: 'eval.EVAL_OUTPUT_TRUNCATED',
    projectId: null,
    resolutionTierId: null,
    quote: null,
    chargedCny: 0.002,
    createdAt: '2026-12-02T00:00:00.000Z',
    updatedAt: '2026-12-02T00:00:00.000Z',
    ...overrides,
  }
}

async function renderEval(): Promise<{ root: { unmount: () => void }; container: HTMLElement }> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter initialEntries={['/eval']}>
        <Eval />
      </MemoryRouter>
    </QueryClientProvider>
  )
  await act(async () => {
    root.render(tree)
  })
  await flush()
  await flushTask()
  return { root, container }
}

beforeEach(() => {
  seedOrg()
  mocks.fetchEvalRuns.mockResolvedValue({ runs: [failedRun()], total: 1 })
  mocks.fetchModels.mockResolvedValue({ models: [], total: 0 })
  mocks.fetchModelVersions.mockResolvedValue([])
})

afterEach(() => {
  resetOrg()
  document.body.innerHTML = ''
})

describe('Eval list — failed run copy', () => {
  it('renders the localized taxonomy sentence instead of the raw backend error', async () => {
    const { root, container } = await renderEval()

    expect(container.textContent).toContain('«eval.runErrors.EVAL_OUTPUT_TRUNCATED»')
    expect(container.textContent).not.toContain('1024-token output cap')
    await act(async () => root.unmount())
  })

  it('maps DATASET_UNAVAILABLE to localized copy instead of the raw dataset sentence', async () => {
    mocks.fetchEvalRuns.mockResolvedValue({
      runs: [failedRun({ errorCode: 'eval.DATASET_UNAVAILABLE', error: 'Dataset ds-internal is not readable' })],
      total: 1,
    })
    const { root, container } = await renderEval()

    expect(container.textContent).toContain('«eval.runErrors.DATASET_UNAVAILABLE»')
    expect(container.textContent).not.toContain('Dataset ds-internal is not readable')
    await act(async () => root.unmount())
  })

  it('uses a localized fallback for legacy rows without an errorCode', async () => {
    mocks.fetchEvalRuns.mockResolvedValue({ runs: [failedRun({ errorCode: null })], total: 1 })
    const { root, container } = await renderEval()

    expect(container.textContent).toContain('«eval.runErrors.UNCODED_FAILURE»')
    expect(container.textContent).not.toContain('1024-token output cap')
    await act(async () => root.unmount())
  })

  it('titles rows with readable model names when the version mapping is known', async () => {
    mocks.fetchModels.mockResolvedValue({
      models: [
        { id: 'mdl-candidate', orgId: 'org-1', name: 'Candidate Model', defaultVersionId: 'ver-candidate', lifecycleState: 'active', createdAt: '', updatedAt: '' },
        { id: 'mdl-base', orgId: 'org-1', name: 'Base Model', defaultVersionId: 'ver-base', lifecycleState: 'active', createdAt: '', updatedAt: '' },
      ],
      total: 2,
    })
    const { root, container } = await renderEval()

    expect(container.textContent).toContain('Candidate Model')
    expect(container.textContent).toContain('Base Model')
    await act(async () => root.unmount())
  })

  it('falls back to short version ids when no model mapping is loaded', async () => {
    const { root, container } = await renderEval()

    expect(container.textContent).toContain('ver-cand')
    expect(container.textContent).toContain('ver-base')
    await act(async () => root.unmount())
  })

  it('uses a localized fallback for unknown codes instead of the stored sentence', async () => {
    mocks.fetchEvalRuns.mockResolvedValue({ runs: [failedRun({ errorCode: 'eval.NEW_FAILURE' })], total: 1 })
    const { root, container } = await renderEval()

    expect(container.textContent).toContain('«eval.runErrors.UNKNOWN_FAILURE»')
    expect(container.textContent).not.toContain('1024-token output cap')
    await act(async () => root.unmount())
  })
})
