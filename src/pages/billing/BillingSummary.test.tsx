import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { flush, flushTask, makeQueryClient, resetOrg, seedOrg } from '@/test/testkit'
import { BillingSummary } from './BillingSummary'

const mocks = vi.hoisted(() => ({
  fetchBalance: vi.fn(),
  fetchOrders: vi.fn(),
}))

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string, o?: Record<string, unknown>) =>
        o ? `${key}(${Object.entries(o).map(([n, v]) => `${n}=${String(v)}`).join(',')})` : key,
    }),
  }
})

vi.mock('@/lib/resources/contracts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/contracts')>()
  return { ...actual, fetchBalance: mocks.fetchBalance, fetchOrders: mocks.fetchOrders }
})

async function renderSummary(onTopup = vi.fn()) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter>
        <BillingSummary onTopup={onTopup} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  await act(async () => {
    root.render(tree)
  })
  await flush()
  await flushTask()
  return { root, container, onTopup }
}

beforeEach(() => {
  seedOrg()
  mocks.fetchBalance.mockResolvedValue({
    balance: { id: 'bal-1', balanceCents: 12345, state: 'active', overdue: false },
    grantCents: 500,
  })
  mocks.fetchOrders.mockResolvedValue([
    { id: 'ord-2', amountCents: 9900, state: 'confirmed', createdAt: '2026-10-09T00:00:00Z' },
    { id: 'ord-1', amountCents: 5000, state: 'settled', createdAt: '2026-10-01T00:00:00Z' },
  ])
})

afterEach(() => {
  resetOrg()
  document.body.innerHTML = ''
})

describe('BillingSummary', () => {
  it('shows localized balance and order states, latest order and contracts/topup entries', async () => {
    const { root, container, onTopup } = await renderSummary()
    const text = container.textContent ?? ''
    expect(text).toContain('billing.summary.title')
    expect(text).toContain('billing.summary.balanceStateActive')
    expect(text).toContain('billing.summary.ordersLabel')
    expect(text).toContain('billing.summary.latestOrder')
    expect(text).toContain('¥99.00')
    expect(text).toContain('billing.summary.orderConfirmed')
    expect(text).not.toContain('¥123.45')
    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(hrefs).toContain('/contracts')

    const topupBtn = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes('topUpNow'))
    expect(topupBtn).toBeTruthy()
    await act(async () => {
      topupBtn!.click()
    })
    expect(onTopup).toHaveBeenCalledTimes(1)
    await act(async () => root.unmount())
  })

  it('renders dashes instead of invented numbers when balance is empty', async () => {
    mocks.fetchBalance.mockResolvedValue({ balance: null, grantCents: 0 })
    mocks.fetchOrders.mockResolvedValue([])
    const { root, container } = await renderSummary()
    const text = container.textContent ?? ''
    expect(text).toContain('billing.summary.balanceState')
    expect(text).not.toContain('¥0')
    expect(text).not.toContain('ACTIVE')
    await act(async () => root.unmount())
  })
})
