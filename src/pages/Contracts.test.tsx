import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { ToastProvider } from '@/components/ui/toast'
import { flush, flushTask, makeQueryClient, ORG, resetOrg, seedOrg } from '@/test/testkit'
import { Contracts } from './Contracts'
import { fetchBalance, fetchOrders } from '@/lib/resources/contracts'
import { fetchInvoices } from '@/lib/resources/invoices'
import type { ContractOrder } from '@/lib/resources/contracts'
import type * as contractsModule from '@/lib/resources/contracts'
import type * as invoicesModule from '@/lib/resources/invoices'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return { ...actual, useTranslation: () => ({ t: (key: string) => key }) }
})

vi.mock('./contracts/CreateOrderPanel', () => ({ CreateOrderPanel: () => null }))

vi.mock('@/lib/resources/contracts', async (importOriginal) => {
  const actual = await importOriginal<typeof contractsModule>()
  return {
    ...actual,
    fetchOrders: vi.fn(),
    fetchBalance: vi.fn(),
    fetchBalanceEntries: vi.fn(),
    cancelOrder: vi.fn(),
    createOrderCheckout: vi.fn(),
  }
})

vi.mock('@/lib/resources/invoices', async (importOriginal) => {
  const actual = await importOriginal<typeof invoicesModule>()
  return { ...actual, fetchInvoices: vi.fn(), requestInvoice: vi.fn() }
})

const ORDER = {
  id: 'order-12345678',
  orgId: ORG.id,
  amountCents: 100,
  settlementPeriodDays: null,
  title: 'Acme',
  titleType: 'personal',
  state: 'draft',
  createdAt: '2026-12-06T00:00:00.000Z',
  updatedAt: '2026-12-06T00:00:00.000Z',
} as unknown as ContractOrder

const mounted: Array<() => void> = []

async function mount() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/contracts']}>
          <Contracts />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
  await act(async () => root.render(tree))
  await flush()
  await flushTask()
  mounted.push(() => act(() => {
    root.unmount()
    container.remove()
  }))
  return container
}

beforeEach(() => {
  vi.clearAllMocks()
  resetOrg()
  seedOrg()
  vi.mocked(fetchOrders).mockResolvedValue([ORDER])
  vi.mocked(fetchBalance).mockResolvedValue({ balance: null, grantCents: 0 })
  vi.mocked(fetchInvoices).mockResolvedValue([])
})

afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount()
  resetOrg()
  document.body.innerHTML = ''
})

describe('Contracts order actions', () => {
  it('keeps explanatory copy out of the Actions cell', async () => {
    const container = await mount()
    const actionsCell = container.querySelector('table tbody tr td:last-child')

    expect(container.textContent).toContain('contracts.payHintPrepay')
    expect(actionsCell?.textContent).not.toContain('contracts.payHintPrepay')
  })

  it('gives the destructive confirm and dismiss different accessible names', async () => {
    const container = await mount()
    const cancel = [...container.querySelectorAll('button')].find((button) => button.textContent === 'contracts.cancel')!
    act(() => cancel.click())
    const dialog = document.querySelector('[role="dialog"]')

    expect(dialog?.textContent).toContain('contracts.cancelConfirm')
    expect(dialog?.textContent).toContain('contracts.cancelKeep')
    expect(dialog?.textContent).not.toContain('common.cancel')
  })
})
