import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { seedOrg, resetOrg, flush } from '@/test/testkit'
import { useLocale } from '@/stores/locale'
import { ProjectDetail } from './ProjectDetail'
import { ToastProvider } from '@/components/ui/toast'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (k: string, o?: Record<string, unknown>) =>
        o ? `${k}(${Object.entries(o).map(([n, v]) => `${n}=${String(v)}`).join(',')})` : k,
      i18n: { language: 'zh' },
    }),
  }
})

const state = vi.hoisted(() => ({
  jobs: [] as Array<Record<string, unknown>>,
  deployments: [] as Array<Record<string, unknown>>,
  runs: [] as Array<Record<string, unknown>>,
}))

vi.mock('@/lib/resources/projects', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/projects')>()
  return {
    ...actual,
    fetchProject: vi.fn(async () => ({
      id: 'proj-1',
      orgId: 'org-1',
      name: 'Contract QA',
      clientLabel: 'Acme',
      status: 'active',
      createdAt: '2026-10-01T00:00:00Z',
      updatedAt: '2026-10-01T00:00:00Z',
    })),
    fetchDeliveries: vi.fn(async () => []),
    fetchProjectUsage: vi.fn(async () => ({
      inferenceCents: 0,
      trainingCents: 0,
      evalCents: 0,
      reservedCents: 0,
      totalCents: 0,
    })),
    fetchProjectSpendLines: vi.fn(async () => []),
  }
})

vi.mock('@/lib/resources/deployments', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/deployments')>()
  return { ...actual, fetchDeployments: vi.fn(async () => ({ deployments: state.deployments })) }
})
vi.mock('@/lib/resources/evals', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/evals')>()
  return { ...actual, fetchEvalRuns: vi.fn(async () => ({ runs: state.runs })) }
})
vi.mock('@/lib/resources/training', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/training')>()
  return { ...actual, fetchTrainingJobs: vi.fn(async () => ({ jobs: state.jobs })) }
})

const mounted: Array<() => void> = []

function mount() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: () => 0 } } })}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/projects/proj-1']}>
          <Routes>
            <Route path="/projects/:projectId" element={<ProjectDetail />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
  act(() => {
    root.render(tree)
  })
  const unmount = () =>
    act(() => {
      root.unmount()
      container.remove()
    })
  mounted.push(unmount)
  return { container, text: () => container.textContent ?? '' }
}

async function settle() {
  await flush()
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
  await flush()
}

beforeEach(() => {
  state.jobs = []
  state.deployments = []
  state.runs = []
  useLocale.setState({ locale: 'en' })
  resetOrg()
  seedOrg()
})

afterEach(() => {
  while (mounted.length) mounted.pop()!()
})

describe('ProjectDetail chain', () => {
  it('routes unavailable deployments to diagnosis without declaring the project live', async () => {
    state.deployments = [{ id: 'dep-failed', name: 'broken', state: 'failed', projectId: 'proj-1' }]
    const { container, text } = mount()
    await settle()
    expect(text()).toContain('projects.chain.inspectTitle')
    expect(text()).not.toContain('projects.chain.nextDoneTitle')
    expect(container.querySelector('.project-action a')?.getAttribute('href')).toBe('/deployments/dep-failed')
  })

  it('counts only strictly attributed training, eval and deployments', async () => {
    state.jobs = [
      { id: 'job-1', state: 'completed', method: 'lora', outputVersionId: 'ver-out-1', projectId: 'proj-1', createdAt: '2026-10-02T00:00:00Z' },
      { id: 'job-other', state: 'completed', method: 'lora', outputVersionId: 'ver-other-9', projectId: 'proj-2', createdAt: '2026-10-02T00:00:00Z' },
    ]
    state.deployments = [
      { id: 'dep-1', name: 'svc-mine', state: 'ready', projectId: 'proj-1' },
      { id: 'dep-2', name: 'svc-other', state: 'ready', projectId: 'proj-2' },
    ]
    state.runs = [
      { id: 'run-1', state: 'completed', scorer: { type: 'exact' }, examplesCount: 10, projectId: 'proj-1' },
      { id: 'run-2', state: 'completed', scorer: { type: 'exact' }, examplesCount: 10, projectId: 'proj-2' },
    ]

    const { container, text } = mount()
    await settle()

    const shown = text()
    expect(shown).toContain('projects.chain.ariaLabel'.replace('ariaLabel', 'title'))
    expect(shown).toContain('projects.chain.nextEvalTitle')
    expect(container.querySelector('.project-action a')?.getAttribute('href')).toContain('candidateVersionId=ver-out-1')
    expect(shown).toContain('svc-mine')
    expect(shown).not.toContain('svc-other')
    expect(shown).toContain('projects.chain.trainingCount(count=1)')
    expect(shown).toContain('projects.chain.serveCount(count=0)')
    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(hrefs).toContain('/deployments/dep-1')
    expect(hrefs).toContain('/training/job-1')
    expect(hrefs).not.toContain('/deployments/dep-2')
  })

  it('version history binds by exact output version; datasets come from job/eval refs', async () => {
    state.jobs = [
      {
        id: 'job-1',
        state: 'completed',
        method: 'lora',
        outputVersionId: 'ver-out-1',
        baseVersionId: 'ver-base-1',
        datasetId: 'ds-used-1',
        projectId: 'proj-1',
        quote: { priceCents: 1200 },
        createdAt: '2026-10-02T00:00:00Z',
      },
    ]
    state.runs = [
      { id: 'run-1', state: 'completed', scorer: { type: 'exact' }, examplesCount: 10, projectId: 'proj-1', candidateVersionId: 'ver-out-1', datasetId: 'ds-used-1', chargedCny: 0.002 },
      { id: 'run-miss', state: 'completed', scorer: { type: 'exact' }, examplesCount: 10, projectId: 'proj-1', candidateVersionId: 'ver-other-9', datasetId: 'ds-other-9', chargedCny: 999 },
    ]
    state.deployments = [
      { id: 'dep-1', name: 'svc-tuned', state: 'ready', projectId: 'proj-1', versionId: 'ver-out-1' },
      { id: 'dep-base', name: 'svc-base', state: 'ready', projectId: 'proj-1', versionId: 'ver-base-1' },
    ]

    const { text } = mount()
    await settle()
    const shown = text()
    const hrefs = [...document.querySelectorAll('a')].map((a) => a.getAttribute('href'))

    expect(shown).toContain('projects.chain.usedDatasetsTitle')
    expect(shown).toContain('projects.chain.dataRefsDetail(count=1,trainUses=1,evalUses=1)')
    expect(shown).toContain('projects.chain.versionTrainingFee')
    expect(shown).toContain('¥0.002')
    expect(shown).toContain('¥12.00')
    expect(shown).toContain('projects.chain.versionEvalLink')
    expect(shown).toContain('projects.chain.versionDirectTitle')
    expect(hrefs).toContain('/eval/run-1')
    expect(hrefs.filter((h) => h === '/eval/run-1').length).toBeGreaterThan(hrefs.filter((h) => h === '/eval/run-miss').length)
    expect(hrefs).toContain('/deployments/dep-1')
    expect(hrefs).toContain('/deployments/dep-base')
  })

  it('keeps an older live service and a running job separate from the candidate waiting for evaluation', async () => {
    state.jobs = [
      { id: 'training', state: 'running', createdAt: '2026-11-03', projectId: 'proj-1' },
      { id: 'next', state: 'completed', outputVersionId: 'v3', baseVersionId: 'v1', createdAt: '2026-11-02', projectId: 'proj-1' },
      { id: 'live', state: 'completed', outputVersionId: 'v2', baseVersionId: 'v1', createdAt: '2026-11-01', projectId: 'proj-1' },
    ]
    state.deployments = [{ id: 'live-service', name: 'production', versionId: 'v2', state: 'ready', projectId: 'proj-1' }]
    const { container } = mount()
    await settle()
    const action = () => container.querySelector('.project-action a')?.getAttribute('href')
    expect(action()).toContain('candidateVersionId=v3')
    expect(container.querySelector('a[href="/training/training"]')).not.toBeNull()
    const candidate = container.querySelector<HTMLSelectElement>('nav select')!
    await act(async () => {
      candidate.value = 'live'
      candidate.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(action()).toBe('/deployments/live-service')
  })

  it('fresh project points at the dataset step with the no-refs guide', async () => {
    const { container, text } = mount()
    await settle()

    expect(text()).toContain('projects.chain.nextDatasetTitle')
    expect(text()).toContain('projects.chain.dataGuideShort')
    expect(text()).not.toContain('projects.chain.stepUnknown')
    expect(container.querySelector('#project-history')).toBeNull()
    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(hrefs.some((h) => h?.startsWith('/datasets?projectId=proj-1'))).toBe(true)
  })
})
