import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Deployment, EvalRun, TrainingJob } from '@/types/api'
import { ProjectSummaryBand } from './ProjectSummaryBand'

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

vi.mock('@/lib/modelDisplay', () => ({
  useVersionModelDisplay: () => new Map<string, string>(),
}))

function job(patch: Partial<TrainingJob>): TrainingJob {
  return {
    id: 'job-1',
    orgId: 'org-1',
    baseModelId: 'mdl-1',
    baseVersionId: 'ver-base',
    datasetId: 'ds-1',
    method: 'lora',
    state: 'completed',
    outputVersionId: 'ver-out',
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

let container: HTMLDivElement
let root: ReturnType<typeof createRoot>

function render(node: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  act(() => {
    root.render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>{node}</MemoryRouter>
      </QueryClientProvider>,
    )
  })
  return container
}

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('ProjectSummaryBand', () => {
  it('shows paired scores, delta and verdict headline when comparison is ready', () => {
    render(
      <ProjectSummaryBand
        projectId="proj-1"
        jobs={[job({})]}
        runs={[run({})]}
        deployments={[]}
        comparison={{ winner: 'candidate', candidateAvgScore: 0.72, baseAvgScore: 0.58, delta: 0.14 }}
        comparisonLoading={false}
        pairedRunId="run-1"
      />,
    )
    expect(container.textContent).toContain('0.72')
    expect(container.textContent).toContain('0.58')
    expect(container.textContent).toContain('(+0.14)')
    expect(container.textContent).toContain('projects.summary.scenarioCandidateWin')
    expect(container.querySelector('a[href="/eval/run-1"]')).not.toBeNull()
    expect(container.querySelector('a[href^="/deployments?new=1"]')).toBeNull()
  })

  it('shows the launch-eval entry when no comparison exists yet', () => {
    render(
      <ProjectSummaryBand
        projectId="proj-1"
        jobs={[job({})]}
        runs={[]}
        deployments={[]}
        comparison={null}
        comparisonLoading={false}
        pairedRunId={null}
      />,
    )
    expect(container.textContent).toContain('projects.summary.noEval')
    expect(container.querySelector('a[href^="/eval?new=1"]')).not.toBeNull()
  })

  it('never renders unknown fees as zero and flags missing items', () => {
    render(
      <ProjectSummaryBand
        projectId="proj-1"
        jobs={[job({ quote: null })]}
        runs={[run({ chargedCny: null })]}
        deployments={[]}
        comparison={null}
        comparisonLoading={false}
        pairedRunId={null}
      />,
    )
    expect(container.textContent).toContain('—')
    expect(container.textContent).toContain('projects.summary.missingSuffix(n=1)')
    expect(container.textContent).not.toContain('projects.summary.totalLabel')
    expect(container.textContent).toContain('projects.summary.viewBilling')
  })

  it('lists the training quote and charged eval separately without summing them', () => {
    render(
      <ProjectSummaryBand
        projectId="proj-1"
        jobs={[job({})]}
        runs={[run({})]}
        deployments={[{ id: 'd1', state: 'ready', createdAt: '2026-01-01T00:00:00Z', name: 'svc' } as Deployment]}
        comparison={null}
        comparisonLoading={false}
        pairedRunId={null}
      />,
    )
    expect(container.textContent).toContain('projects.summary.trainingQuoted')
    expect(container.textContent).toContain('¥30.00')
    expect(container.textContent).toContain('¥5.00')
    expect(container.textContent).not.toContain('projects.summary.totalLabel')
    expect(container.textContent).toContain('projects.summary.readyCount(ready=1,total=1)')
  })
})
