import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { flush, flushTask, makeQueryClient, resetOrg, seedOrg } from '@/test/testkit'
import { JobList } from './JobList'

const mocks = vi.hoisted(() => ({ fetchModels: vi.fn(), fetchModelVersions: vi.fn() }))

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string, opts?: { defaultValue?: string }) => opts?.defaultValue ?? `«${key}»`,
    }),
  }
})

vi.mock('@/lib/resources/models', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/models')>()
  return { ...actual, fetchModels: mocks.fetchModels, fetchModelVersions: mocks.fetchModelVersions }
})

function job(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'job-1',
    baseModelId: 'mdl-llama',
    baseVersionId: 'ver-llama',
    datasetId: 'ds-1',
    method: 'lora',
    state: 'failed',
    error: 'loss exploded at step 40',
    resume: { count: 0, limit: 3, resumedFrom: null },
    outputVersionId: null,
    quote: null,
    ...overrides,
  }
}

async function renderJobList(jobs: Array<Record<string, unknown>>): Promise<{ root: { unmount: () => void }; container: HTMLElement }> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const jobsQ = {
    list: { isLoading: false, isError: false, error: null, refetch: vi.fn() },
    jobs,
    count: jobs.length,
    activeCount: 0,
    terminalCount: jobs.length,
    stateCounts: {},
  }
  const actions = {
    cancel: { isPending: false, mutate: vi.fn() },
    resume: { isPending: false, mutate: vi.fn() },
    confirmCancelId: null,
    setConfirmCancelId: vi.fn(),
  }
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter>
        <JobList
          jobsQ={jobsQ as never}
          filterState=""
          setFilterState={() => {}}
          groupFilter="all"
          setGroupFilter={() => {}}
          actions={actions as never}
          onOpenForm={() => {}}
        />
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
  mocks.fetchModels.mockResolvedValue({
    models: [
      { id: 'mdl-llama', orgId: 'org-1', name: 'Llama Demo', defaultVersionId: 'ver-llama', lifecycleState: 'active', createdAt: '', updatedAt: '' },
      { id: 'mdl-qwen', orgId: 'org-1', name: 'Qwen Demo', defaultVersionId: 'ver-qwen', lifecycleState: 'active', createdAt: '', updatedAt: '' },
    ],
    total: 2,
  })
  mocks.fetchModelVersions.mockResolvedValue([])
})

afterEach(() => {
  resetOrg()
  document.body.innerHTML = ''
})

describe('JobList — readable titles and masked failure reasons', () => {
  it('keeps the project on both output actions and hides an exhausted retry', async () => {
    const { root, container } = await renderJobList([
      job({ state: 'completed', outputVersionId: 'tuned', projectId: 'p+1' }),
      job({ id: 'job-2', resume: { count: 3, limit: 3, resumedFrom: null } }),
    ])
    expect(container.querySelector('a[href^="/eval?"]')?.getAttribute('href')).toContain('&projectId=p%2B1')
    expect(container.querySelector('a[href^="/deployments?"]')?.getAttribute('href')).toContain('&projectId=p%2B1')
    expect(container.textContent).not.toContain('«training.list.resume»')
    await act(async () => root.unmount())
  })
  it('leads completed rows with same-question comparison carrying both versions, deploy secondary', async () => {
    const { root, container } = await renderJobList([
      job({ state: 'completed', outputVersionId: 'tuned' }),
    ])
    const compare = container.querySelector('a[href^="/eval?"]')
    const href = compare?.getAttribute('href') ?? ''
    expect(href).toContain('new=1')
    expect(href).toContain('candidateVersionId=tuned')
    expect(href).toContain('baseVersionId=ver-llama')
    expect(compare?.className).toContain('bg-enterprise-indigo')
    expect(compare?.className).toContain('text-enterprise-on-accent')
    expect(compare?.getAttribute('aria-label')).toContain('Llama Demo')
    expect(compare?.getAttribute('aria-label')).toContain('tuned')
    const deploy = container.querySelector('a[href^="/deployments?"]')
    expect(deploy?.className).toContain('bg-enterprise-surface')
    expect(deploy?.className).not.toContain('text-enterprise-on-accent')
    await act(async () => root.unmount())
  })
  it('shows a concise matched recovery hint for a memory failure without the raw reason', async () => {
    const { root, container } = await renderJobList([
      job({ error: 'CUDA out of memory at step 9 SECRETDETAIL' }),
    ])
    expect(container.textContent).toContain('«training.list.failureKind.oom»')
    expect(container.textContent).not.toContain('SECRETDETAIL')
    await act(async () => root.unmount())
  })
  it('titles rows with the readable base model name plus method, not the method alone', async () => {
    const { root, container } = await renderJobList([
      job({ id: 'job-1', baseModelId: 'mdl-llama', baseVersionId: 'ver-llama' }),
      job({ id: 'job-2', baseModelId: 'mdl-qwen', baseVersionId: 'ver-qwen' }),
    ])

    expect(container.textContent).toContain('Llama Demo · lora')
    expect(container.textContent).toContain('Qwen Demo · lora')
    await act(async () => root.unmount())
  })

  it('never prints the raw stored failure reason on the row', async () => {
    const { root, container } = await renderJobList([job()])

    expect(container.textContent).toContain('«trainingDetail.unknownFailure»')
    expect(container.textContent).not.toContain('loss exploded at step 40')
    await act(async () => root.unmount())
  })

  it('never prints a long raw failure reason either', async () => {
    const { root, container } = await renderJobList([
      job({ id: 'job-long', error: `${'boom '.repeat(120)}TAILMARKER` }),
    ])

    expect(container.textContent).toContain('«trainingDetail.unknownFailure»')
    expect(container.textContent).not.toContain('TAILMARKER')
    expect(container.textContent).not.toContain('boom boom boom')
    await act(async () => root.unmount())
  })

  it('falls back to the method title when the model mapping is missing', async () => {
    mocks.fetchModels.mockResolvedValue({ models: [], total: 0 })
    const { root, container } = await renderJobList([job({ baseVersionId: 'ver-unknown' })])

    expect(container.textContent).toContain('01lora')
    expect(container.textContent).not.toContain('Llama Demo')
    await act(async () => root.unmount())
  })
})
