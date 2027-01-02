import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import { flush } from '@/test/testkit'
import type { Deployment, TrainingJob } from '@/types/api'
import { ActiveOpsPanel } from './ActiveOpsPanel'

const mounted: Array<() => void> = []

function deployment(overrides: Partial<Deployment>): Deployment {
  return {
    id: 'dep-1',
    orgId: 'org-1',
    modelId: 'model-1',
    versionId: 'ver-1',
    name: 'ep-1',
    state: 'ready',
    endpointUrl: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  } as Deployment
}

async function mount(props: { deployments: Deployment[]; jobs: TrainingJob[]; evalRuns: never[] }) {
  await i18n.changeLanguage('zh')
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      <MemoryRouter>
        <ActiveOpsPanel deployments={props.deployments} jobs={props.jobs} evalRuns={props.evalRuns} />
      </MemoryRouter>,
    )
  })
  await flush()
  mounted.push(() =>
    act(() => {
      root.unmount()
      container.remove()
    }),
  )
  return container
}

function gridClass(container: HTMLElement): string {
  return container.querySelector('.grid')?.className ?? ''
}

describe('ActiveOpsPanel', () => {
  afterEach(() => {
    while (mounted.length) mounted.pop()!()
  })

  it('does not duplicate in-flight deployments in the queue (deployments cell owns them)', async () => {
    const container = await mount({
      deployments: [deployment({ id: 'dep-cold', name: 'cold-ep', state: 'provisioning' })],
      jobs: [],
      evalRuns: [],
    })

    const link = Array.from(container.querySelectorAll('a')).find((a) => a.getAttribute('href') === '/deployments/dep-cold')
    expect(link).toBeUndefined()
    expect(container.textContent).not.toContain('运行中队列')
  })

  it('uses one column when only the attention panel renders', async () => {
    const container = await mount({
      deployments: [deployment({ id: 'dep-fail', name: 'bad-ep', state: 'failed' })],
      jobs: [],
      evalRuns: [],
    })

    expect(container.textContent).toContain('bad-ep')
    expect(gridClass(container)).not.toContain('md:grid-cols-2')
  })

  it('keeps failed jobs and services reachable when several fail at once', async () => {
    const deployments = Array.from({ length: 6 }, (_, i) => deployment({ id: `fail-${i}`, state: 'failed' }))
    const container = await mount({ deployments, jobs: [{ id: 'broken-job', state: 'failed' } as TrainingJob], evalRuns: [] })
    expect(container.querySelector('a[href="/deployments/fail-5"]')).toBeTruthy()
    expect(container.querySelector('a[href="/training/broken-job"]')?.textContent).toContain('查看原因')
  })

  it('does not leave a dangling count fragment after a single-item cause', async () => {
    const run = {
      id: 'eval-fail-1',
      orgId: 'org-1',
      candidateVersionId: 'ver-1',
      baseVersionId: null,
      mode: 'single',
      datasetId: 'ds-1',
      state: 'failed',
      scorer: { type: 'exact_match' },
      examplesCount: 3,
      candidateSummary: null,
      baseSummary: null,
      reportUri: null,
      error: null,
      errorCode: 'EVAL_OUTPUT_TRUNCATED',
      projectId: null,
      resolutionTierId: null,
      quote: null,
      chargedCny: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    }
    const container = await mount({ deployments: [], jobs: [], evalRuns: [run as never] })

    expect(container.textContent).toContain('输出达到长度上限')
    expect(container.textContent).not.toContain(' · 1')
  })

  it('uses two columns when both panels render', async () => {
    const container = await mount({
      deployments: [deployment({ id: 'dep-fail', name: 'bad-ep', state: 'failed' })],
      jobs: [{ id: 'job-1', state: 'running', method: 'lora' } as TrainingJob],
      evalRuns: [],
    })

    expect(gridClass(container)).toContain('md:grid-cols-2')
  })
})
