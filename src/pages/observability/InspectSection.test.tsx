import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, useSearchParams } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { ApiError } from '@/lib/api'
import { fetchObservabilityDeployment, fetchObservabilityTraining } from '@/lib/resources/observability'
import { flush, flushTask, makeQueryClient, resetOrg, seedOrg } from '@/test/testkit'
import { InspectSection } from './InspectSection'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return { ...actual, useTranslation: () => ({ t: (key: string) => `«${key}»` }) }
})

vi.mock('@/lib/resources/observability', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/observability')>()
  return {
    ...actual,
    fetchObservabilityDeployment: vi.fn(),
    fetchObservabilityTraining: vi.fn(),
  }
})

function SearchProbe() {
  const [searchParams] = useSearchParams()
  return <output data-testid="search-params">{searchParams.toString()}</output>
}

async function renderInspect(): Promise<{ root: { unmount: () => void }; container: HTMLElement }> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter initialEntries={['/observability?tab=inspect']}>
        <InspectSection deploymentOptions={[]} jobOptions={[]} />
        <SearchProbe />
      </MemoryRouter>
    </QueryClientProvider>
  )
  await act(async () => {
    root.render(tree)
  })
  await flush()
  return { root, container }
}

function inputById(container: HTMLElement, id: string): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>(`#${id}`)
  if (!input) throw new Error(`no input #${id}`)
  return input
}

function buttonByLabel(container: HTMLElement, label: string): HTMLButtonElement {
  const button = [...container.querySelectorAll('button')].find((item) => item.getAttribute('aria-label') === label)
  if (!button) throw new Error(`no button ${label}`)
  return button
}

async function typeInto(input: HTMLInputElement, value: string) {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

beforeEach(() => {
  seedOrg()
  vi.mocked(fetchObservabilityDeployment).mockResolvedValue(null as never)
  vi.mocked(fetchObservabilityTraining).mockResolvedValue({ job: null } as never)
})

afterEach(() => {
  resetOrg()
  document.body.innerHTML = ''
})

describe('InspectSection — manual id lookup', () => {
  it('keeps the deployment action idle until clicked, then commits the id and fetches', async () => {
    const { root, container } = await renderInspect()
    const button = buttonByLabel(container, '«observability.fetchDeploymentAria»')

    expect(button.disabled).toBe(true)
    expect(button.textContent).toContain('observability.fetch')
    expect(button.textContent).not.toContain('observability.fetching')

    await typeInto(inputById(container, 'obs-deploymentId'), 'dep-1')
    expect(button.disabled).toBe(false)

    await act(async () => {
      button.click()
    })
    await flush()
    await flushTask()

    expect(fetchObservabilityDeployment).toHaveBeenCalledWith('org-1', 'dep-1')
    expect(container.querySelector('[data-testid="search-params"]')?.textContent).toContain('deploymentId=dep-1')
    await act(async () => root.unmount())
  })

  it('keeps the training action idle until clicked, then commits the id and fetches', async () => {
    const { root, container } = await renderInspect()
    const button = buttonByLabel(container, '«observability.fetchTrainingAria»')

    expect(button.disabled).toBe(true)
    expect(button.textContent).toContain('observability.fetch')
    expect(button.textContent).not.toContain('observability.fetching')

    await typeInto(inputById(container, 'obs-jobId'), 'job-1')
    expect(button.disabled).toBe(false)

    await act(async () => {
      button.click()
    })
    await flush()
    await flushTask()

    expect(fetchObservabilityTraining).toHaveBeenCalledWith('org-1', 'job-1')
    expect(container.querySelector('[data-testid="search-params"]')?.textContent).toContain('jobId=job-1')
    await act(async () => root.unmount())
  })

  it('renders localized copy for a missing deployment instead of the raw API error', async () => {
    vi.mocked(fetchObservabilityDeployment).mockRejectedValueOnce(
      new ApiError({ code: 'observability.DEPLOYMENT_NOT_FOUND', message: 'Deployment not found: dep-missing', status: 404 }),
    )
    const { root, container } = await renderInspect()

    await typeInto(inputById(container, 'obs-deploymentId'), 'dep-missing')
    await act(async () => {
      buttonByLabel(container, '«observability.fetchDeploymentAria»').click()
    })
    await flush()
    await flushTask()

    expect(container.textContent).toContain('«deploymentDetail.notFound404»')
    expect(container.textContent).not.toContain('observability.DEPLOYMENT_NOT_FOUND')
    expect(container.textContent).not.toContain('Deployment not found: dep-missing')
    await act(async () => root.unmount())
  })

  it('renders localized copy for a missing training job instead of the raw API error', async () => {
    vi.mocked(fetchObservabilityTraining).mockRejectedValueOnce(
      new ApiError({ code: 'observability.JOB_NOT_FOUND', message: 'Training job not found: job-missing', status: 404 }),
    )
    const { root, container } = await renderInspect()

    await typeInto(inputById(container, 'obs-jobId'), 'job-missing')
    await act(async () => {
      buttonByLabel(container, '«observability.fetchTrainingAria»').click()
    })
    await flush()
    await flushTask()

    expect(container.textContent).toContain('«trainingDetail.notFoundTitle»')
    expect(container.textContent).not.toContain('observability.JOB_NOT_FOUND')
    expect(container.textContent).not.toContain('Training job not found: job-missing')
    await act(async () => root.unmount())
  })

  it('never prints a stored training error on the tenant summary', async () => {
    vi.mocked(fetchObservabilityTraining).mockResolvedValueOnce({
      job: {
        jobId: 'job-1',
        orgId: 'org-1',
        baseModelId: 'model-1',
        baseVersionId: 'ver-1',
        datasetId: 'ds-1',
        method: 'lora',
        state: 'failed',
        outputVersionId: null,
        error: 'private runner diagnostic',
        createdAt: '2026-12-06T00:00:00.000Z',
        updatedAt: '2026-12-06T00:00:00.000Z',
        progress: { state: 'failed', elapsedSeconds: 1 },
      },
    })
    const { root, container } = await renderInspect()

    await typeInto(inputById(container, 'obs-jobId'), 'job-1')
    await act(async () => {
      buttonByLabel(container, '«observability.fetchTrainingAria»').click()
    })
    await flush()
    await flushTask()

    expect(container.textContent).toContain('«trainingDetail.unknownFailure»')
    expect(container.textContent).not.toContain('private runner diagnostic')
    await act(async () => root.unmount())
  })
})
