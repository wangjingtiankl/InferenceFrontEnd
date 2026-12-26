import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/components/ui/toast'
import { flush, flushTask, makeQueryClient, resetOrg, seedOrg } from '@/test/testkit'
import { ServerlessEstimatePanel } from './ServerlessEstimatePanel'
import type { ModelVersion } from '@/types/api'

const mocks = vi.hoisted(() => ({
  fetchMeteredEligibility: vi.fn(),
  fetchServerlessEstimate: vi.fn(),
  createServerlessDeployment: vi.fn(),
  fetchDeployment: vi.fn(),
  startDeployment: vi.fn(),
}))

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return { ...actual, useTranslation: () => ({ t: (key: string) => `«${key}»` }) }
})

vi.mock('@/lib/resources/deployments', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/deployments')>()
  return {
    ...actual,
    fetchMeteredEligibility: mocks.fetchMeteredEligibility,
    fetchDeployment: mocks.fetchDeployment,
    startDeployment: mocks.startDeployment,
  }
})

vi.mock('@/lib/resources/sizing', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/sizing')>()
  return {
    ...actual,
    fetchServerlessEstimate: mocks.fetchServerlessEstimate,
    createServerlessDeployment: mocks.createServerlessDeployment,
  }
})

const VERSION = {
  id: 'ver-1',
  orgId: 'org-1',
  modelId: 'mdl-1',
  versionNumber: 1,
  lifecycleState: 'available',
  visibility: 'private',
  manifestUri: 'mock://ver-1',
  detectionResult: { family: 'llama' },
  lineageType: 'upload',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
} as unknown as ModelVersion

async function renderPanel(): Promise<{ root: { unmount: () => void }; container: HTMLElement }> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <ToastProvider>
        <MemoryRouter>
          <ServerlessEstimatePanel orgId="org-1" modelId="mdl-1" versions={[VERSION]} />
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

beforeEach(() => {
  seedOrg()
  mocks.fetchMeteredEligibility.mockResolvedValue(false)
})

afterEach(() => {
  resetOrg()
  document.body.innerHTML = ''
})

describe('ServerlessEstimatePanel — metered eligibility', () => {
  it('shows ordinary tenants only the dedicated-deployment guide, no metered dead end', async () => {
    const { root, container } = await renderPanel()

    expect(container.textContent).toContain('«serverless.dedicatedTitle»')
    expect(container.textContent).toContain('«serverless.dedicatedDesc»')
    const cta = Array.from(container.querySelectorAll('a')).find((a) => (a.textContent ?? '').includes('«serverless.dedicatedCta»'))
    expect(cta?.getAttribute('href')).toBe('/deployments?modelId=mdl-1&versionId=ver-1')
    expect(container.textContent).not.toContain('«serverless.deployOperatorOnly»')
    expect(container.textContent).not.toContain('«serverless.title»')
    expect(container.querySelector('#serverless-version')).toBeNull()
    await act(async () => root.unmount())
  })

  it('shows the full metered panel only to metered-eligible orgs', async () => {
    mocks.fetchMeteredEligibility.mockResolvedValue(true)
    const { root, container } = await renderPanel()

    expect(container.querySelector('#serverless-version')).not.toBeNull()
    expect(container.textContent).toContain('«serverless.estimate»')
    expect(container.textContent).toContain('«serverless.deploy»')
    expect(container.textContent).not.toContain('«serverless.dedicatedCta»')
    await act(async () => root.unmount())
  })
})
