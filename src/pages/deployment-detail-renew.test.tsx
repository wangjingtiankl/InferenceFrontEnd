// A refused renewal is a VERDICT, not a fault (ADR-0052 ticket #56): the
// platform refused to extend an endpoint whose promised configuration has no
// current measurement, and the endpoint KEEPS SERVING until its window ends.
//
// The console used to render the wire's raw code ("deployment-lifecycle.
// RESERVED_NO_MEASUREMENT") through formatApiError — which reads as a bug
// worth retrying. It must render the curated sentence instead: the endpoint
// is fine, the renewal is not available right now.
//
// Rendered through the console's own providers with the resource fetchers
// stubbed at the network seam and i18n marking keys, so the assertion
// targets the copy the console picked for the refusal.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/components/ui/toast'
import { flush, flushTask, makeQueryClient, resetOrg, seedOrg } from '@/test/testkit'
import { ApiError } from '@/lib/api'
import type { Deployment } from '@/types/api'
import { DeploymentDetail } from './DeploymentDetail'

const NO_MEASUREMENT = 'deployment-lifecycle.RESERVED_NO_MEASUREMENT'

const state = vi.hoisted(() => ({
  renew: vi.fn(async (_orgId: string, _deploymentId: string, _duration: string, _expectedUntil: string) => ({
    deployment: {} as unknown,
    paidCents: 0,
    reservedUntil: '2026-10-27T00:00:00.000Z',
    duration: 'week' as const,
  })),
  deployment: {
    id: 'dep-1',
    orgId: 'org-1',
    modelId: 'model-1',
    versionId: 'ver-1',
    name: 'reserved-ep',
    state: 'ready',
    endpointUrl: null,
    createdAt: '2026-10-20T00:00:00.000Z',
    updatedAt: '2026-10-20T00:00:00.000Z',
    billingMode: 'prepaid',
    keepWarm: true,
    reservedUntil: '2026-10-27T00:00:00.000Z',
    declaredSpec: { speedTps: 64, contextLength: 2048, peakConcurrency: 1 },
    reservedDuration: 'week',
  } as unknown as Deployment,
}))

vi.mock('react-i18next', async () => {
  // The real module stays real (the locale store calls initReactI18next);
  // only the hook is stubbed to mark keys («key»), so an assertion names the
  // copy the console picked for a given key. The mark is not the key itself,
  // so the taxonomy reads it as a resolved translation — the same convention
  // src/lib/error-taxonomy.test.ts uses.
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({ t: (k: string) => `«${k}»` }),
  }
})

vi.mock('@/lib/resources/deployments', async (importOriginal) => {
  // The key factory stays real — the page builds its query keys with it.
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

vi.mock('@/lib/resources/reservedEndpoints', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/reservedEndpoints')>()
  return {
    ...actual,
    fetchReservedPrice: vi.fn(async () => ({
      tiers: [{ duration: 'week' as const, priceCents: 1200, availability: 'available' as const }],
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

describe('DeploymentDetail — a renewal refused for lack of measurement', () => {
  beforeEach(() => {
    seedOrg()
    state.renew.mockReset()
    state.renew.mockImplementation(async () => {
      throw new ApiError({
        code: NO_MEASUREMENT,
        message:
          'This endpoint cannot be renewed right now — its promised configuration has no current measurement. The endpoint keeps serving until its window ends.',
        status: 409,
      })
    })
  })

  afterEach(() => {
    resetOrg()
    document.body.innerHTML = ''
  })

  it('shows the curated sentence, not the wire code, and keeps the endpoint on screen', async () => {
    const { root, container } = await renderDetail()

    const renewButton = buttonByText(container, '«deploymentDetail.reserved.renew»')
    expect(renewButton).toBeDefined()
    await act(async () => {
      renewButton?.click()
    })
    await flush()

    const dialog = document.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    const confirmButton = buttonByText(dialog as ParentNode, '«deploymentDetail.reserved.renew»')
    expect(confirmButton).toBeDefined()
    await act(async () => {
      confirmButton?.click()
    })
    await flush()
    await flushTask()

    expect(state.renew).toHaveBeenCalledTimes(1)

    const shown = document.body.textContent ?? ''
    // The curated copy for that code. The sentence itself belongs to the
    // locales (both carry it — src/lib/error-taxonomy.test.ts guards the key);
    // what the console owes here is picking this key for this code instead
    // of a generic failure message.
    expect(shown).toContain('«deployments.error.noMeasurement»')
    // The wire code is a diagnostic, not the tenant's copy.
    expect(shown).not.toContain('RESERVED_NO_MEASUREMENT')

    // The endpoint itself is untouched: it is still serving until its window
    // ends, so the detail page keeps showing it.
    expect(container.textContent ?? '').toContain('reserved-ep')

    await act(async () => {
      root.unmount()
    })
  })
})
