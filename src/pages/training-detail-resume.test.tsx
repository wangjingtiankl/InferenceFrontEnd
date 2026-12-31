import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/components/ui/toast'
import { flush, flushTask, makeQueryClient, resetOrg, seedOrg } from '@/test/testkit'
import { ApiError } from '@/lib/api'
import { TrainingDetail } from './TrainingDetail'

const state = vi.hoisted(() => ({
  job: {} as Record<string, unknown>,
  resume: vi.fn(async () => ({ job: {} })),
}))

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return { ...actual, useTranslation: () => ({ t: (k: string) => `«${k}»` }) }
})

vi.mock('@/lib/resources/training', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/training')>()
  return {
    ...actual,
    fetchTrainingJob: vi.fn(async () => ({ job: state.job })),
    resumeTrainingJob: state.resume,
  }
})

vi.mock('@/lib/resources/models', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/models')>()
  return {
    ...actual,
    fetchModels: vi.fn(async () => ({ models: [], total: 0 })),
    fetchModelVersions: vi.fn(async () => []),
  }
})

if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}

function failedJob(resume: { count: number; limit: number; resumedFrom: string | null }, extra: Record<string, unknown> = {}): void {
  state.job = {
    id: 'job-7',
    orgId: 'org-1',
    baseModelId: 'model-1',
    baseVersionId: 'ver-1',
    datasetId: 'ds-1',
    method: 'lora',
    state: 'failed',
    spec: {
      baseModelVersion: 'ver-1',
      dataset: 'ds-1',
      method: 'lora',
      hyperparameters: { learning_rate: 0.0002 },
      outputTarget: 'adapter',
    },
    resume,
    error: 'epoch 3 lost — checkpoint restored',
    createdAt: '2026-11-10T00:00:00.000Z',
    updatedAt: '2026-11-10T06:00:00.000Z',
    ...extra,
  }
}

async function renderDetail(): Promise<{ root: { unmount: () => void }; container: HTMLElement }> {
  const qc = makeQueryClient()
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/training/job-7']}>
          <Routes>
            <Route path="/training/:id" element={<TrainingDetail />} />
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

function resumeButton(scope: ParentNode): HTMLButtonElement | undefined {
  return Array.from(scope.querySelectorAll('button')).find((b) => b.textContent === '«trainingDetail.resume»')
}

describe('TrainingDetail — the resume budget comes off the wire', () => {
  beforeEach(() => {
    seedOrg()
    state.resume.mockReset()
    state.resume.mockImplementation(async () => ({ job: {} }))
  })

  afterEach(() => {
    resetOrg()
    document.body.innerHTML = ''
  })

  it('keeps the project and output version when continuing a completed job', async () => {
    failedJob({ count: 0, limit: 3, resumedFrom: null }, { state: 'completed', outputVersionId: 'v+2', projectId: 'p&1', error: null })
    const { root, container } = await renderDetail()
    expect(container.querySelector('a[href^="/eval?"]')?.getAttribute('href')).toContain('candidateVersionId=v%2B2&baseVersionId=ver-1&projectId=p%261&scorer=exact_match')
    expect(container.querySelector('a[href^="/deployments?"]')?.getAttribute('href')).toContain('versionId=v%2B2&projectId=p%261')
    expect(container.querySelector('[aria-current="step"]')?.textContent).toContain('trainingDetail.flow.completed')
    expect(container.textContent).not.toContain('trainingDetail.flow.failed')
    await act(async () => root.unmount())
  })

  it('shows resume.count/resume.limit and leaves the attempt open while the budget lasts', async () => {
    failedJob({ count: 1, limit: 3, resumedFrom: null })
    const { root, container } = await renderDetail()

    expect(container.textContent).toContain('1/3')
    const btn = resumeButton(container)
    expect(btn?.disabled).toBe(false)
    expect(btn?.getAttribute('title')).toBe('«trainingDetail.retryFromCheckpoint»')
    await act(async () => {
      root.unmount()
    })
  })

  it('a spent budget disables the button and stops promising a retry', async () => {
    failedJob({ count: 3, limit: 3, resumedFrom: null })
    const { root, container } = await renderDetail()

    expect(container.textContent).toContain('3/3')
    const btn = resumeButton(container)
    expect(btn?.disabled).toBe(true)
    expect(btn?.getAttribute('title')).toBe('«trainingDetail.resumeLimit»')
    expect(btn?.getAttribute('title')).not.toContain('retryFromCheckpoint')
    await act(async () => {
      root.unmount()
    })
  })

  it('does not read an OOM verdict out of job.error — the attempt stays open', async () => {
    failedJob({ count: 0, limit: 3, resumedFrom: null }, { error: 'Non-recoverable failure: CUDA out of memory' })
    const { root, container } = await renderDetail()

    const btn = resumeButton(container)
    expect(btn?.disabled).toBe(false)
    expect(btn?.getAttribute('title')).toBe('«trainingDetail.retryFromCheckpoint»')
    await act(async () => {
      root.unmount()
    })
  })

  it('never prints the stored backend error on the job summary', async () => {
    failedJob({ count: 0, limit: 3, resumedFrom: null }, { error: 'private runner diagnostic: node x failed' })
    const { root, container } = await renderDetail()

    expect(container.textContent).toContain('«trainingDetail.unknownFailure»')
    expect(container.textContent).not.toContain('private runner diagnostic')
    await act(async () => root.unmount())
  })

  it('never prints a raw OOM diagnostic that can carry hardware capacity facts', async () => {
    failedJob({ count: 0, limit: 3, resumedFrom: null }, { error: 'torch.cuda.OutOfMemoryError: CUDA out of memory. Tried to allocate 2.00 GiB' })
    const { root, container } = await renderDetail()

    expect(container.textContent).toContain('«trainingDetail.unknownFailure»')
    expect(container.textContent).not.toContain('OutOfMemoryError')
    expect(container.textContent).not.toContain('2.00 GiB')
    await act(async () => root.unmount())
  })

  it('reads the continued-from job from resume.resumedFrom', async () => {
    failedJob({ count: 0, limit: 3, resumedFrom: 'job-parent-0001' })
    const { root, container } = await renderDetail()

    expect(container.querySelector('[title="job-parent-0001"]')).not.toBeNull()
    await act(async () => {
      root.unmount()
    })
  })

  it('a job that was never a continuation reads as empty, not as an invented id', async () => {
    failedJob({ count: 0, limit: 3, resumedFrom: null })
    const { root, container } = await renderDetail()

    expect(container.querySelector('[title="job-parent-0001"]')).toBeNull()
    expect(container.textContent).toContain('«trainingDetail.label.sourceJobId»—')
    await act(async () => {
      root.unmount()
    })
  })

  it('renders the verdict the wire answers with — the resource sentence only for NON_RECOVERABLE_FAILURE', async () => {
    const cases: readonly [string, string][] = [
      ['training-lifecycle.RESUME_LIMIT_EXCEEDED', '«trainingDetail.resumeLimitReached»'],
      ['training-lifecycle.CHECKPOINT_NOT_FOUND', '«trainingDetail.noCheckpoint»'],
      ['training-lifecycle.NON_RECOVERABLE_FAILURE', '«trainingDetail.oomNonRecoverable»'],
    ]
    for (const [code, copy] of cases) {
      failedJob({ count: 1, limit: 3, resumedFrom: null })
      const { root, container } = await renderDetail()
      state.resume.mockRejectedValueOnce(
        new ApiError({ code, message: 'refused', status: code.endsWith('CHECKPOINT_NOT_FOUND') ? 404 : 409 }),
      )
      await act(async () => {
        resumeButton(container)?.click()
      })
      await flush()
      expect(container.textContent).toContain(copy)
      if (!code.endsWith('NON_RECOVERABLE_FAILURE')) {
        expect(container.textContent).not.toContain('«trainingDetail.oomNonRecoverable»')
      }
      await act(async () => {
      root.unmount()
    })
      document.body.innerHTML = ''
    }
  })
})
