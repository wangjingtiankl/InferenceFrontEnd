import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/components/ui/toast'
import { flush, flushTask, makeQueryClient, resetOrg, seedOrg, ORG } from '@/test/testkit'
import type { Deployment } from '@/types/api'
import { DeploymentDetail } from './DeploymentDetail'

const state = vi.hoisted(() => ({
  del: vi.fn(async (_orgId: string, _deploymentId: string) => undefined),
  deployment: {} as unknown as Deployment,
}))

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return { ...actual, useTranslation: () => ({ t: (k: string) => `«${k}»` }) }
})

vi.mock('@/lib/resources/deployments', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/deployments')>()
  return {
    ...actual,
    fetchDeployment: vi.fn(async () => state.deployment),
    fetchDeploymentTimeline: vi.fn(async () => ({
      state: 'ready',
      createdAt: '2026-10-20T00:00:00.000Z',
      updatedAt: '2026-10-20T00:00:00.000Z',
      events: [],
    })),
    deleteDeployment: state.del,
  }
})

vi.mock('@/lib/resources/reservedEndpoints', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/reservedEndpoints')>()
  return {
    ...actual,
    fetchReservedPrice: vi.fn(async () => ({
      tiers: [{ duration: 'week' as const, priceCents: 1200, availability: 'available' as const }],
    })),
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

function row(overrides: Partial<Deployment> = {}): Deployment {
  return {
    id: 'dep-1',
    orgId: ORG.id,
    modelId: 'model-1',
    versionId: 'ver-1',
    name: 'df-pre-2026-11-27',
    state: 'ready',
    endpointUrl: 'https://togence.com/api/v1',
    createdAt: '2026-10-20T00:00:00.000Z',
    updatedAt: '2026-10-20T00:00:00.000Z',
    billingMode: 'prepaid',
    keepWarm: true,
    reservedUntil: '2026-10-27T00:00:00.000Z',
    declaredSpec: { speedTps: 64, contextLength: 2048, peakConcurrency: 1 },
    reservedDuration: 'week',
    ...overrides,
  } as unknown as Deployment
}

async function renderDetail(): Promise<{ root: { unmount: () => void }; container: HTMLElement }> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/deployments/dep-1']}>
          <Routes>
            <Route path="/deployments/:id" element={<DeploymentDetail />} />
            <Route path="/deployments" element={<p>deployment-list-sentinel</p>} />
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

function buttonByText(scope: ParentNode, text: string): HTMLButtonElement | undefined {
  return Array.from(scope.querySelectorAll('button')).find((b) => b.textContent === text)
}

function dialog(): HTMLElement {
  const el = document.querySelector('[role="dialog"]')
  expect(el).not.toBeNull()
  return el as HTMLElement
}

async function typePhrase(value: string) {
  const input = dialog().querySelector<HTMLInputElement>('#confirm-phrase')
  expect(input).not.toBeNull()
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, value)
    input?.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

async function openReleaseDialog(container: HTMLElement): Promise<HTMLElement> {
  const release = buttonByText(container, '«deploymentDetail.release»')
  expect(release).toBeDefined()
  await act(async () => {
    release?.click()
  })
  await flush()
  return dialog()
}

describe('DeploymentDetail — releasing an endpoint (gh #79)', () => {
  beforeEach(() => {
    seedOrg()
    state.del.mockReset()
    state.del.mockImplementation(async () => undefined)
  })

  afterEach(() => {
    resetOrg()
    document.body.innerHTML = ''
  })

  it('asks for a typed RELEASE before it deletes anything', async () => {
    state.deployment = row()
    const { root, container } = await renderDetail()
    const box = await openReleaseDialog(container)

    const confirm = buttonByText(box, '«deploymentDetail.release»')
    expect(confirm).toBeDefined()
    expect(confirm?.disabled).toBe(true)

    await act(async () => {
      confirm?.click()
    })
    expect(state.del).not.toHaveBeenCalled()

    await typePhrase('RELEASE')
    await act(async () => {
      confirm?.click()
    })
    await flush()
    expect(state.del).toHaveBeenCalledTimes(1)
    expect(state.del).toHaveBeenCalledWith(ORG.id, 'dep-1')

    await act(async () => {
      root.unmount()
    })
  })

  it('returns to the deployments list after a successful release', async () => {
    state.deployment = row()
    const { root, container } = await renderDetail()
    const box = await openReleaseDialog(container)

    await typePhrase('RELEASE')
    const confirm = buttonByText(box, '«deploymentDetail.release»')
    await act(async () => {
      confirm?.click()
    })
    await flush()
    await flushTask()

    expect(state.del).toHaveBeenCalledWith(ORG.id, 'dep-1')
    expect(container.textContent).toContain('deployment-list-sentinel')
    expect(buttonByText(container, '«deploymentDetail.release»')).toBeUndefined()

    await act(async () => {
      root.unmount()
    })
  })

  it('names the served window as not refunded', async () => {
    state.deployment = row({ state: 'ready' })
    const { root, container } = await renderDetail()
    const box = await openReleaseDialog(container)

    const desc = box.querySelector('#confirm-desc')?.textContent ?? ''
    expect(desc).toContain('«deploymentDetail.releaseDesc»')
    expect(desc).toContain('«deploymentDetail.releaseRefundServed»')
    expect(desc).not.toContain('releaseRefundPending')

    await act(async () => {
      root.unmount()
    })
  })

  it('reverses the bought window when the endpoint was never delivered', async () => {
    state.deployment = row({ state: 'loading' })
    const { root, container } = await renderDetail()
    const box = await openReleaseDialog(container)

    const desc = box.querySelector('#confirm-desc')?.textContent ?? ''
    expect(desc).toContain('«deploymentDetail.releaseRefundPending»')
    expect(desc).not.toContain('releaseRefundServed')

    await act(async () => {
      root.unmount()
    })
  })

  it('says nothing about windows on a metered endpoint', async () => {
    state.deployment = row({ billingMode: 'metered', reservedUntil: null, reservedDuration: null })
    const { root, container } = await renderDetail()
    const box = await openReleaseDialog(container)

    const desc = box.querySelector('#confirm-desc')?.textContent ?? ''
    expect(desc).toContain('«deploymentDetail.releaseDesc»')
    expect(desc).not.toContain('releaseRefund')

    await act(async () => {
      root.unmount()
    })
  })

  it('release trigger is a weak red outline while the dialog confirm stays solid', async () => {
    state.deployment = row()
    const { root, container } = await renderDetail()

    const trigger = buttonByText(container, '«deploymentDetail.release»')
    expect(trigger).toBeDefined()
    expect(trigger!.className).toContain('border-enterprise-danger')
    expect(trigger!.className).toContain('text-enterprise-danger')
    expect(trigger!.className).not.toContain('bg-enterprise-danger text-enterprise-on-accent')

    const box = await openReleaseDialog(container)
    const confirm = buttonByText(box, '«deploymentDetail.release»')
    expect(confirm!.className).toContain('bg-enterprise-danger')
    expect(confirm!.className).toContain('text-enterprise-on-accent')

    await act(async () => {
      root.unmount()
    })
  })

  it('offers no release on a row that already ended', async () => {
    state.deployment = row({ state: 'failed', endpointUrl: null })
    const { root, container } = await renderDetail()

    expect(buttonByText(container, '«deploymentDetail.release»')).toBeUndefined()

    await act(async () => {
      root.unmount()
    })
  })
})
