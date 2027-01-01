import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { makeQueryClient, seedOrg, resetOrg, flush } from '@/test/testkit'
import { Observability } from './Observability'
import { Deployments } from './Deployments'
import { useOrg } from '@/stores/org'
import { ORG_PICKER_EVENT, useOrgGuard, type OrgGuardFlavor, type OrgGuardResult } from '@/components/OrgGuard'

vi.mock('react-i18next', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-i18next')>()
  return { ...actual, useTranslation: () => ({ t: (k: string) => k }) }
})

const mocks = vi.hoisted(() => ({ toast: vi.fn() }))
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: mocks.toast }) }))

const ZERO_BREAKDOWN = {
  value: 0,
  unit: 'cny',
  periodStart: '2026-01-01T00:00:00Z',
  periodEnd: '2026-01-02T00:00:00Z',
  aggregation: 'sum',
  source: 'rollup',
  rollupLag: null,
} as const

vi.mock('@/lib/resources/observability', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/observability')>()
  return {
    ...actual,
    fetchObservabilityUsage: vi.fn(async () => ({
      usage: { inference: ZERO_BREAKDOWN, training: ZERO_BREAKDOWN, storage: ZERO_BREAKDOWN },
      advancedAccess: { granted: false },
    })),
    fetchObservabilityDeployment: vi.fn(),
    fetchObservabilityTraining: vi.fn(),
  }
})
vi.mock('@/lib/resources/deployments', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/deployments')>()
  return {
    ...actual,
    fetchDeployments: vi.fn(async () => ({ deployments: [], total: 0 })),
    startDeployment: vi.fn(),
  }
})
vi.mock('@/lib/resources/training', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/training')>()
  return { ...actual, fetchTrainingJobs: vi.fn(async () => ({ jobs: [], total: 0 })) }
})
vi.mock('@/lib/resources/models', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/models')>()
  return { ...actual, fetchModels: vi.fn(async () => ({ models: [], total: 0 })), fetchModelVersions: vi.fn(async () => []) }
})

const mounted: Array<() => void> = []

function mountPage(entry: string, ui: ReactElement) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      <QueryClientProvider client={makeQueryClient()}>
        <MemoryRouter initialEntries={[entry]}>{ui}</MemoryRouter>
      </QueryClientProvider>,
    )
  })
  const unmount = () =>
    act(() => {
      root.unmount()
      container.remove()
    })
  mounted.push(unmount)
  return { container, unmount }
}

async function settle() {
  await flush()
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  resetOrg()
  seedOrg()
})

afterEach(() => {
  while (mounted.length) mounted.pop()!()
  localStorage.clear()
})

describe('Observability — org with zero data', () => {
  it('renders the empty states, not a crash', async () => {
    const { container } = mountPage('/observability', <Observability />)
    await settle()

    const text = container.textContent ?? ''
    expect(text).toContain('observability.title')
    expect(text).toContain('observability.noDeploymentsOrJobs')
    expect(text).toContain('observability.noUsageInRange')
    expect(text).toContain('observability.enterDeploymentAndFetch')
    expect(text).toContain('observability.enterJobAndFetch')
    expect(text).not.toContain('common.errorTitle')
  })
})

describe('Deployments — org with zero data', () => {
  it('opens the wizard alone and returns to the empty list', async () => {
    const { container } = mountPage('/deployments', <Deployments />)
    await settle()

    const text = container.textContent ?? ''
    expect(text).toContain('deployments.title')
    expect(text).not.toContain('deployments.noDeployments')
    expect(container.querySelector('#deploy-step-1')).not.toBeNull()
    expect(text).not.toContain('common.errorTitle')
    await act(async () => { container.querySelector<HTMLButtonElement>('button[aria-controls="deploy-wizard-panel"]')!.click() })
    expect(container.querySelector('#deploy-step-1')).toBeNull()
    expect(container.textContent).toContain('deployments.noDeployments')
  })
})

const GUARD_FLAVOR: OrgGuardFlavor = {
  titleKey: 'training.noOrgTitle',
  descKey: 'training.noOrgDesc',
  illustration: 'training',
}

let guard: OrgGuardResult | null = null
function GuardProbe() {
  guard = useOrgGuard(GUARD_FLAVOR)
  return <>{guard.node}</>
}

describe('OrgGuard — unified no-org states', () => {
  it('missing org: per-page flavor + picker handoff button', async () => {
    act(() => {
      useOrg.setState({ orgs: [], activeOrgId: null, loading: false, error: null })
    })
    const onOpen = vi.fn()
    window.addEventListener(ORG_PICKER_EVENT, onOpen)
    const { container } = mountPage('/training', <GuardProbe />)

    expect(guard?.state).toBe('missing')
    const text = container.textContent ?? ''
    expect(text).toContain('training.noOrgTitle')
    expect(text).toContain('training.noOrgDesc')
    expect(text).toContain('common.selectOrg')
    act(() => {
      container.querySelector('button')?.click()
    })
    expect(onOpen).toHaveBeenCalledTimes(1)
    window.removeEventListener(ORG_PICKER_EVENT, onOpen)
  })

  it('orgs fetch failed with empty cache: retry is visible', async () => {
    act(() => {
      useOrg.setState({ orgs: [], activeOrgId: null, loading: false, error: 'orgs.loadFailed: boom' })
    })
    const { container } = mountPage('/training', <GuardProbe />)

    expect(guard?.state).toBe('error')
    const text = container.textContent ?? ''
    expect(text).toContain('orgs.loadFailed: boom')
    expect(text).toContain('common.retry')
    expect(text).not.toContain('common.selectOrg')
  })

  it('stale-but-usable orgs list: NOT blocked', async () => {
    seedOrg()
    act(() => {
      useOrg.setState({ error: 'orgs.loadFailed: stale' })
    })
    const { container } = mountPage('/training', <GuardProbe />)

    expect(guard?.state).toBe('ready')
    expect(guard?.node).toBeNull()
    expect(container.textContent ?? '').toBe('')
  })

  it('loading: skeleton action — no picker button yet', async () => {
    act(() => {
      useOrg.setState({ orgs: [], activeOrgId: null, loading: true, error: null })
    })
    const { container } = mountPage('/training', <GuardProbe />)

    expect(guard?.state).toBe('loading')
    const text = container.textContent ?? ''
    expect(text).toContain('training.noOrgTitle')
    expect(text).not.toContain('common.selectOrg')
  })
})
