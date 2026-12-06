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
  return { root, container }
}

describe('EvalDetail — a failed run shows localised copy plus the quotable errorCode', () => {
  beforeEach(() => {
    seedOrg()
    state.response = { run: failedRun(), report: null, settledLegs: null }
  })

  afterEach(() => {
    resetOrg()
    document.body.innerHTML = ''
  })

  it('renders the code-mapped sentence and the errorCode, not the raw backend sentence', async () => {
    const { root, container } = await renderDetail()

    expect(container.textContent).toContain('«eval.runErrors.EVAL_OUTPUT_TRUNCATED»')
    expect(container.textContent).toContain('«eval.detail.errorCodeLabel»')
    expect(container.textContent).toContain('eval.EVAL_OUTPUT_TRUNCATED')
    expect(container.textContent).not.toContain('1024-token output cap')
    expect(container.textContent).not.toContain('«eval.pollingPaused»')
    await act(async () => {
      root.unmount()
    })
  })

  it('legacy rows use localized fallback copy and keep the stored sentence only in the raw payload', async () => {
    state.response = { run: failedRun({ errorCode: null }), report: null, settledLegs: null }
    const { root, container } = await renderDetail()

    expect(container.textContent).toContain('«eval.runErrors.UNCODED_FAILURE»')
    expect(container.textContent).not.toContain('«eval.detail.errorCodeLabel»')
    const rawPayloadToggle = [...container.querySelectorAll('button')].find((button) => button.textContent?.includes('«common.rawPayload»'))
    expect(rawPayloadToggle).toBeDefined()
    await act(async () => {
      rawPayloadToggle!.click()
    })
    expect(container.textContent).toContain('1024-token output cap')
    await act(async () => {
      root.unmount()
    })
  })

  it('unknown codes use localized fallback copy and keep the stored sentence only in the raw payload', async () => {
    state.response = { run: failedRun({ errorCode: 'eval.NEW_FAILURE' }), report: null, settledLegs: null }
    const { root, container } = await renderDetail()

    expect(container.textContent).toContain('«eval.runErrors.UNKNOWN_FAILURE»')
    expect(container.textContent).not.toContain('1024-token output cap')
    const rawPayloadToggle = [...container.querySelectorAll('button')].find((button) => button.textContent?.includes('«common.rawPayload»'))
    expect(rawPayloadToggle).toBeDefined()
    await act(async () => {
      rawPayloadToggle!.click()
    })
    expect(container.textContent).toContain('1024-token output cap')
    await act(async () => {
      root.unmount()
    })
  })

  it('maps DATASET_UNAVAILABLE to localized copy and keeps the raw sentence in the payload', async () => {
    state.response = {
      run: failedRun({ errorCode: 'eval.DATASET_UNAVAILABLE', error: 'Dataset ds-internal is not readable' }),
      report: null,
      settledLegs: null,
    }
    const { root, container } = await renderDetail()

    expect(container.textContent).toContain('«eval.runErrors.DATASET_UNAVAILABLE»')
    expect(container.textContent).not.toContain('Dataset ds-internal is not readable')
    const rawPayloadToggle = [...container.querySelectorAll('button')].find((button) => button.textContent?.includes('«common.rawPayload»'))
    expect(rawPayloadToggle).toBeDefined()
    await act(async () => {
      rawPayloadToggle!.click()
    })
    expect(container.textContent).toContain('Dataset ds-internal is not readable')
    await act(async () => {
      root.unmount()
    })
  })

  it('settlement and fee copy use version vocabulary and sub-yuan precision', async () => {
    state.response = { run: failedRun(), report: null, settledLegs: [{ leg: 'candidate', chargedCny: 0.002 }] }
    const { root, container } = await renderDetail()

    expect(container.textContent).toContain('«eval.detail.partiallyCharged»')
    expect(container.textContent).toContain('«eval.detail.failedDesc»')
    expect(container.textContent).not.toContain('«eval.detail.failedDescTerminal»')
    expect(container.textContent).toContain('«eval.detail.settledLegsTitle»')
    expect(container.textContent).toContain('«eval.detail.settledLegsLeg»')
    expect(container.textContent).toContain('0.002')
    await act(async () => {
      root.unmount()
    })
  })
})
