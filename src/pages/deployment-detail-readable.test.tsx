import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/components/ui/toast'
import { flush, flushTask, makeQueryClient, resetOrg, seedOrg } from '@/test/testkit'
import type { Deployment } from '@/types/api'
import { DeploymentDetail } from './DeploymentDetail'

const state = vi.hoisted(() => ({
  renew: vi.fn(async (_orgId: string, _deploymentId: string, _duration: string, _expectedUntil: string) => ({
    deployment: {} as unknown,
    paidCents: 0,
    reservedUntil: '2099-01-01T00:00:00Z',
    duration: 'month' as const,
  })),
  deployment: {
    id: 'dep-1',
    orgId: 'org-1',
    modelId: 'model-1',
    versionId: 'ver-1',
    name: 'reserved-ep',
    state: 'ready',
    endpointUrl: 'https://togence.com/api/v1',
    createdAt: '2026-10-20T00:00:00.000Z',
    updatedAt: '2026-10-20T00:00:00.000Z',
    billingMode: 'prepaid',
    keepWarm: true,
    reservedUntil: '2099-01-01T00:00:00Z',
    declaredSpec: { speedTps: 64, contextLength: 2048, peakConcurrency: 1 },
    reservedDuration: 'week',
  } as unknown as Deployment,
}))

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({ t: (k: string) => `«${k}»` }),
  }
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
  }
})

vi.mock('@/lib/resources/models', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/models')>()
  return {
    ...actual,
    fetchModel: vi.fn(async () => ({ id: 'model-1', orgId: 'org-1', name: 'Qwen2.5-7B-Instruct', defaultVersionId: 'ver-1', lifecycleState: 'active', createdAt: '2026-10-01T00:00:00.000Z', updatedAt: '2026-10-01T00:00:00.000Z' })),
    fetchModelVersion: vi.fn(async () => ({ id: 'ver-1', orgId: 'org-1', modelId: 'model-1', versionNumber: 3, tag: 'v2026.01', lifecycleState: 'available', visibility: 'private', manifestUri: 's3://x', detectionResult: null, lineageType: 'upload' })),
  }
})

vi.mock('@/lib/resources/reservedEndpoints', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/reservedEndpoints')>()
  return {
    ...actual,
    fetchReservedPrice: vi.fn(async () => ({
      tiers: [
        { duration: 'day' as const, priceCents: 1200, availability: 'available' as const },
        { duration: 'week' as const, priceCents: 200, availability: 'unavailable' as const },
        { duration: 'month' as const, priceCents: 99900, availability: 'available' as const },
      ],
    })),
    renewReservedDeployment: state.renew,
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

async function renderDetail(): Promise<{ root: { unmount: () => void }; container: HTMLElement }> {
  const qc = makeQueryClient()
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/deployments/dep-1']}>
          <Routes>
            <Route path="/deployments/:id" element={<DeploymentDetail />} />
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

describe('DeploymentDetail — readable model/version, endpoint copy, cURL, renew default', () => {
  beforeEach(() => {
    seedOrg()
    state.renew.mockClear()
    state.deployment = { ...state.deployment, name: 'reserved-ep', endpointUrl: 'https://togence.com/api/v1' }
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(async () => {}) },
      configurable: true,
    })
  })

  afterEach(() => {
    resetOrg()
    document.body.innerHTML = ''
  })

  it('shows the readable model name and version tag next to the short IDs', async () => {
    const { root, container } = await renderDetail()

    expect(container.textContent).toContain('Qwen2.5-7B-Instruct')
    expect(container.textContent).toContain('v2026.01')

    await act(async () => {
      root.unmount()
    })
  })

  it('copies the endpoint and shows a copyable minimal cURL prefilled with the deployment name', async () => {
    const { root, container } = await renderDetail()

    expect(container.textContent).toContain('curl -X POST')
    expect(container.textContent).toContain('/api/v1/chat/completions')
    expect(container.textContent).not.toContain('"/v1/chat/completions"')
    expect(container.textContent).toContain('"reserved-ep"')

    const copyButtons = Array.from(container.querySelectorAll('button')).filter((b) => b.textContent === '«common.copy»')
    expect(copyButtons.length).toBeGreaterThanOrEqual(2)
    const curlBtn = copyButtons.find((b) => b.closest('div')?.textContent?.includes('deploymentDetail.curlExample.title'))
    const endpointBtn = copyButtons.find((b) => b !== curlBtn)
    expect(curlBtn).toBeTruthy()
    expect(endpointBtn).toBeTruthy()
    await act(async () => {
      endpointBtn?.click()
    })
    await flush()
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('https://togence.com/api/v1')

    await act(async () => {
      curlBtn?.click()
    })
    await flush()
    const curlText = vi.mocked(navigator.clipboard.writeText).mock.calls.at(-1)?.[0] as string
    expect(curlText).toContain('curl -X POST "https://togence.com/api/v1/chat/completions"')
    expect(curlText).toContain('"model": "reserved-ep"')

    await act(async () => {
      root.unmount()
    })
  })

  it('escapes single quotes in the shell-quoted cURL payload', async () => {
    state.deployment = { ...state.deployment, name: "o'brien-ep" }
    const { root, container } = await renderDetail()

    const copyButtons = Array.from(container.querySelectorAll('button')).filter((b) => b.textContent === '«common.copy»')
    const curlBtn = copyButtons.find((b) => b.closest('div')?.textContent?.includes('deploymentDetail.curlExample.title'))
    await act(async () => {
      curlBtn?.click()
    })
    await flush()
    const curlText = vi.mocked(navigator.clipboard.writeText).mock.calls.at(-1)?.[0] as string
    expect(curlText).toContain(`"model": "o'\\''brien-ep"`)

    await act(async () => {
      root.unmount()
    })
  })

  it('expired term: shows the term badge and record address without claiming callability', async () => {
    state.deployment = { ...state.deployment, reservedUntil: '2020-01-01T00:00:00Z' }
    const { root, container } = await renderDetail()

    expect(container.textContent).toContain('«deploymentDetail.expiry.expiredTitle»')
    expect(container.textContent).toContain('«deploymentDetail.expiry.renewNowExpired»')
    expect(container.textContent).not.toContain('curl -X POST')
    expect(container.querySelector('a[href="https://togence.com/api/v1"]')).toBeNull()
    expect(container.textContent).toContain('https://togence.com/api/v1')
    const copyButtons = Array.from(container.querySelectorAll('button')).filter((b) => b.textContent === '«common.copy»')
    expect(copyButtons.length).toBe(1)

    await act(async () => {
      root.unmount()
    })
  })

  it('flips to expired without reload when the term ends while staying on the page', async () => {
    vi.useFakeTimers()
    try {
      const start = Date.parse('2026-10-20T00:00:00Z')
      vi.setSystemTime(start)
      state.deployment = { ...state.deployment, reservedUntil: new Date(start + 60_000).toISOString() }
      const qc = makeQueryClient()
      const container = document.createElement('div')
      document.body.appendChild(container)
      const root = createRoot(container)
      await act(async () => {
        root.render(
          <QueryClientProvider client={qc}>
            <ToastProvider>
              <MemoryRouter initialEntries={['/deployments/dep-1']}>
                <Routes>
                  <Route path="/deployments/:id" element={<DeploymentDetail />} />
                </Routes>
              </MemoryRouter>
            </ToastProvider>
          </QueryClientProvider>,
        )
      })
      await flush()
      await act(async () => {
        vi.advanceTimersByTime(1)
      })
      await flush()
      expect(container.textContent).toContain('curl -X POST')

      await act(async () => {
        vi.setSystemTime(start + 61_000)
        vi.advanceTimersByTime(61_000)
      })
      await flush()
      expect(container.textContent).toContain('«deploymentDetail.expiry.expiredTitle»')
      expect(container.textContent).not.toContain('curl -X POST')

      await act(async () => {
        root.unmount()
      })
    } finally {
      vi.useRealTimers()
    }
  })

  it('defaults renewal to the first available tier and keeps a manual switch', async () => {
    const { root, container } = await renderDetail()

    const select = container.querySelector<HTMLSelectElement>('#dep-renew-duration')
    expect(select?.value).toBe('day')

    await act(async () => {
      select!.value = 'month'
      select!.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await flush()
    expect(container.querySelector<HTMLSelectElement>('#dep-renew-duration')?.value).toBe('month')

    const renewButton = buttonByText(container, '«deploymentDetail.reserved.renew»')
    expect(renewButton?.disabled).toBe(false)
    await act(async () => {
      renewButton?.click()
    })
    await flush()

    const dialog = document.querySelector('[role="dialog"]')
    const confirmButton = buttonByText(dialog as ParentNode, '«deploymentDetail.reserved.renew»')
    await act(async () => {
      confirmButton?.click()
    })
    await flush()
    await flushTask()

    expect(state.renew).toHaveBeenCalledTimes(1)
    expect(state.renew.mock.calls[0]?.[2]).toBe('month')

    await act(async () => {
      root.unmount()
    })
  })
})
