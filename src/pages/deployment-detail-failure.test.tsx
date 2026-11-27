// gh #303 — a deployment row can be hard-deleted while its durable failure
// fact survives. The detail route must fall back to GET /deployments/:id/failure
// on 404, so the console can still explain why that deployment failed.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/components/ui/toast'
import { flush, flushTask, makeQueryClient, resetOrg, seedOrg } from '@/test/testkit'
import { stubFetch, stubResponse } from '@/test/fetch-stub'
import type { Deployment } from '@/types/api'
import { DeploymentDetail } from './DeploymentDetail'

const FAILURE = {
  deploymentId: 'dep-deleted',
  failureCode: 'deployment-lifecycle.RUNTIME_LOAD_FAILED',
  failureMessage: 'Model load timed out for deployment dep-deleted',
  failedAt: '2026-11-20T10:00:00.000Z',
  deletedAt: '2026-11-20T11:00:00.000Z',
  logTailAvailable: false as const,
}

const state = vi.hoisted(() => ({ detailStatus: 404 }))

const LIVE_DEPLOYMENT = {
  id: 'dep-live',
  orgId: 'org-1',
  modelId: 'model-1',
  versionId: 'ver-1',
  name: 'live-deployment',
  state: 'ready',
  endpointUrl: null,
  createdAt: '2026-11-20T00:00:00.000Z',
  updatedAt: '2026-11-20T00:00:00.000Z',
  billingMode: 'metered',
  keepWarm: false,
  reservedUntil: null,
  projectId: null,
  coldStartEstimate: null,
  startupClass: null,
} as unknown as Deployment

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({ t: (key: string) => `«${key}»` }),
  }
})

function notFound(message = 'Deployment not found') {
  return stubResponse(
    { error: { code: 'deployment-lifecycle.DEPLOYMENT_NOT_FOUND', message } },
    { status: 404 },
  )
}

function installFetch() {
  return stubFetch([
    [
      '/deployments/dep-deleted/failure',
      () => stubResponse({ success: true, data: FAILURE }),
    ],
    [
      '/deployments/dep-deleted/timeline',
      () => notFound('Timeline not found'),
    ],
    [
      '/deployments/dep-live/timeline',
      () => stubResponse({
        success: true,
        data: {
          state: 'ready',
          createdAt: LIVE_DEPLOYMENT.createdAt,
          updatedAt: LIVE_DEPLOYMENT.updatedAt,
          events: [],
        },
      }),
    ],
    [
      '/deployments/dep-deleted',
      () => state.detailStatus === 404
        ? notFound()
        : stubResponse({ error: { code: 'test.DETAIL_FAILED', message: 'Detail failed' } }, { status: state.detailStatus }),
    ],
    [
      '/deployments/dep-live',
      () => stubResponse({ success: true, data: { deployment: LIVE_DEPLOYMENT } }),
    ],
  ])
}

const roots: Root[] = []
const originalFetch = globalThis.fetch

async function renderDetail(id = 'dep-deleted'): Promise<HTMLElement> {
  const queryClient = makeQueryClient()
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  const tree: ReactElement = (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={[`/deployments/${id}`]}>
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
  await flush()
  return container
}

beforeEach(() => {
  seedOrg()
  state.detailStatus = 404
})

afterEach(async () => {
  for (const root of roots.splice(0)) {
    await act(async () => root.unmount())
  }
  resetOrg()
  document.body.innerHTML = ''
  globalThis.fetch = originalFetch
})

describe('DeploymentDetail — durable failure after deletion', () => {
  it('falls back to the failure face on detail 404 and sends no projectId filter', async () => {
    const fetchMock = installFetch()
    const container = await renderDetail()

    expect(container.textContent).toContain('«deploymentDetail.deletedFailure.title»')
    expect(container.textContent).toContain(FAILURE.failureCode)
    expect(container.textContent).toContain(FAILURE.failureMessage)
    expect(container.textContent).toContain('dep-deleted')

    const failureUrl = fetchMock.mock.calls
      .map(([url]) => String(url))
      .find((url) => url.includes('/deployments/dep-deleted/failure'))
    expect(failureUrl).toContain('/api/deployments/dep-deleted/failure?orgId=org-1')
    expect(failureUrl).not.toContain('projectId')
  })

  it('does not request the durable failure face while the deployment row exists', async () => {
    const fetchMock = installFetch()
    const container = await renderDetail('dep-live')

    expect(container.textContent).toContain('live-deployment')
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/failure'))).toBe(false)
  })

  it('does not mistake another detail error for a deleted deployment', async () => {
    state.detailStatus = 500
    const fetchMock = installFetch()
    const container = await renderDetail()

    expect(container.textContent).toContain('test.DETAIL_FAILED')
    expect(container.textContent).toContain('Detail failed')
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/failure'))).toBe(false)
  })
})
