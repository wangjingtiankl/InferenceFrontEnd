// Empty-org smoke — a brand-new org has zero deployments, jobs, and usage.
// Pages must render their designed empty states, not a crash boundary or a
// blank screen. Resource fetchers are mocked to empty payloads the way
// useDeployWizard.test.tsx does (vi.mock + importOriginal spread); i18n
// echoes keys so assertions target i18n keys, not locale strings.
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

// Partial mock — stores/locale pulls the real initReactI18next, so the i18n
// instance still initializes; only the hook is stubbed to echo keys.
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
    createDeployment: vi.fn(),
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
vi.mock('@/lib/resources/gpu', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/gpu')>()
  return { ...actual, fetchGpuCatalogEntries: vi.fn(async () => []), fetchGpuCatalogObject: vi.fn(async () => null) }
})

// Mounted roots stay subscribed to the org store — track and unmount every
// mount between tests (same discipline as OrgRouteGate.test.tsx).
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

// flush() covers microtasks; one macrotask round inside act lets TanStack's
// deferred observer notifications commit the post-resolution render.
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
  seedOrg() // an org exists — it just has no data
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
    // The route error boundary fallback must not be what rendered.
    expect(text).not.toContain('common.errorTitle')
  })
})

describe('Deployments — org with zero data', () => {
  it('renders the empty list state and auto-opens the wizard', async () => {
    const { container } = mountPage('/deployments', <Deployments />)
    await settle()

    const text = container.textContent ?? ''
    expect(text).toContain('deployments.title')
    expect(text).toContain('deployments.noDeployments')
    // Empty list auto-expands the wizard — step-1 card is in the DOM.
    expect(container.querySelector('#deploy-step-1')).not.toBeNull()
    expect(text).not.toContain('common.errorTitle')
  })
})

// —— Unified no-org states, exercised through OrgGuard's own interface. ——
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
    // The select-org button hands off through the one ritual — event first.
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
