import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/components/ui/toast'
import { flush, flushTask, makeQueryClient, resetOrg, seedOrg } from '@/test/testkit'
import { Billing } from './Billing'

const mocks = vi.hoisted(() => ({
  fetchBalance: vi.fn(),
  fetchMeteredEligibility: vi.fn(),
}))

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return { ...actual, useTranslation: () => ({ t: (key: string) => `«${key}»` }) }
})

vi.mock('./billing/UsageBlock', () => ({ UsageBlock: () => null }))
vi.mock('./billing/InferenceLinesCard', () => ({ InferenceLinesCard: () => null }))
vi.mock('./billing/EvalChargesCard', () => ({ EvalChargesCard: () => null }))
vi.mock('./billing/EstimateBox', () => ({ EstimateBox: () => null }))
vi.mock('./billing/InvoicesCard', () => ({ InvoicesCard: () => <div>invoices-stub</div> }))
vi.mock('./billing/ReferralCard', () => ({ ReferralCard: () => null }))

vi.mock('./billing/useUsageRange', () => ({
  useUsageRange: () => ({
    from: '2026-01-01',
    setFrom: vi.fn(),
    to: '2026-01-31',
    setTo: vi.fn(),
    range: { from: '2026-01-01', to: '2026-01-31' },
    dateError: null,
    lastFetchedAt: null,
    isRangeInvalid: false,
    isSevenActive: false,
    isThirtyActive: false,
    storage: { data: undefined, isLoading: false, isFetching: false, isError: false, error: null, refetch: vi.fn() },
    isFetching: false,
    handleFetch: vi.fn(),
    handlePreset: vi.fn(),
  }),
}))

vi.mock('./billing/useWallet', () => ({
  TOPUP_MIN_CENTS: 1_000,
  TOPUP_MAX_CENTS: 5_000_000,
  useWallet: () => ({
    activeOrgId: 'org-1',
    topupFlow: null,
    topupPrefill: null,
    balance: { isLoading: false, isError: false, error: null, refetch: vi.fn() },
    balanceCents: 3_000,
    grantCents: 0,
    runwayHours: null,
    topup: { isPending: false, variables: undefined, mutate: vi.fn() },
    customYuan: '',
    setCustomYuan: vi.fn(),
    customCents: null,
    pollExpired: false,
    refetch: vi.fn(),
  }),
}))

vi.mock('@/lib/resources/contracts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/contracts')>()
  return { ...actual, fetchBalance: mocks.fetchBalance }
})

vi.mock('@/lib/resources/deployments', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/deployments')>()
  return { ...actual, fetchMeteredEligibility: mocks.fetchMeteredEligibility }
})

const mounted: Array<() => void> = []

async function mount(initialEntry: string) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <ToastProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Billing />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
  await act(async () => {
    root.render(tree)
  })
  await flush()
  await flushTask()
  mounted.push(() => act(() => {
    root.unmount()
    container.remove()
  }))
  return container
}

beforeEach(() => {
  seedOrg()
  mocks.fetchBalance.mockResolvedValue({ balance: { balanceCents: 3_000 } })
  mocks.fetchMeteredEligibility.mockResolvedValue(true)
  HTMLElement.prototype.scrollIntoView = vi.fn()
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0)
    return 1
  })
})

afterEach(() => {
  mounted.splice(0).forEach((unmount) => unmount())
  resetOrg()
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('Billing — low balance banner and unified threshold', () => {
  it('sends the top-up action to this page wallet instead of /contracts', async () => {
    const container = await mount('/billing?tab=usage')
    expect(container.textContent).toContain('2026-01-01 00:00 – 2026-01-31 23:59:59.999 UTC')

    expect(container.textContent).toContain('«consoleUx.billing.lowBalanceAlert»')
    const bannerButton = Array.from(container.querySelectorAll('button')).find((b) => (b.textContent ?? '').includes('«consoleUx.billing.topUpNow»'))
    expect(bannerButton).toBeDefined()
    const bannerLink = Array.from(container.querySelectorAll('a')).find((a) => (a.textContent ?? '').includes('«consoleUx.billing.topUpNow»'))
    expect(bannerLink).toBeUndefined()

    await act(async () => {
      bannerButton?.click()
    })
    await flush()
    await flushTask()

    const overviewPanel = container.querySelector('#billing-panel-overview')
    expect(overviewPanel?.hasAttribute('hidden')).toBe(false)
    const topupRegion = container.querySelector<HTMLElement>('#billing-wallet-topup')
    expect(topupRegion).not.toBeNull()
    expect(document.activeElement).toBe(topupRegion)
    expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalled()
  })

  it('flags a ¥30 balance as low in the wallet card under the unified ¥50 threshold', async () => {
    const container = await mount('/billing?tab=overview')

    expect(container.textContent).toContain('«billing.wallet.lowBalance»')
  })
})

describe('Billing — pricing tiers live with the estimate, tab params stay compatible', () => {
  it('shows pricing tiers in the estimate panel', async () => {
    const container = await mount('/billing?tab=estimate')

    const estimatePanel = container.querySelector('#billing-panel-estimate')
    const invoicesPanel = container.querySelector('#billing-panel-invoices')
    expect(estimatePanel?.hasAttribute('hidden')).toBe(false)
    expect(estimatePanel?.textContent).toContain('«billing.pricingTiersTitle»')
    expect(invoicesPanel?.textContent).not.toContain('«billing.pricingTiersTitle»')
  })

  it('keeps the invoices tab working without the tiers table', async () => {
    const container = await mount('/billing?tab=invoices')

    const invoicesPanel = container.querySelector('#billing-panel-invoices')
    expect(invoicesPanel?.hasAttribute('hidden')).toBe(false)
    expect(invoicesPanel?.textContent).toContain('invoices-stub')
    expect(invoicesPanel?.textContent).not.toContain('«billing.pricingTiersTitle»')
  })
})
