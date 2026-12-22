import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { setTimeout as delay } from 'node:timers/promises'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, makeQueryClient, seedOrg, resetOrg, flush } from '@/test/testkit'
import { formatPrice } from '@/lib/format'
import { useWallet, safeCheckoutTarget, TOPUP_MIN_CENTS, TOPUP_MAX_CENTS } from './useWallet'
import { fetchBalanceEntries } from '@/lib/resources/contracts'
import { WalletCard } from './WalletCard'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (k: string, o?: Record<string, unknown>) =>
        o ? `${k}(${Object.entries(o).map(([n, v]) => `${n}=${String(v)}`).join(',')})` : k,
    }),
  }
})

const mocks = vi.hoisted(() => ({ toast: vi.fn(), createWalletTopup: vi.fn() }))
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: mocks.toast }) }))

vi.mock('@/lib/resources/billing', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('@/lib/resources/billing')
  return {
    ...actual,
    createWalletTopup: mocks.createWalletTopup,
  }
})

vi.mock('@/lib/resources/contracts', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('@/lib/resources/contracts')
  return {
    ...actual,
    fetchBalance: vi.fn(async () => ({ balance: null, grantCents: 0 })),
    fetchBalanceEntries: vi.fn(async () => []),
  }
})

const yuan = (cents: number) => formatPrice(cents / 100)

function withProviders(entry: string) {
  return (node: ReactElement) => (
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter initialEntries={[entry]}>{node}</MemoryRouter>
    </QueryClientProvider>
  )
}

function setup(entry: string) {
  return renderHook(() => useWallet(), withProviders(entry))
}

async function settle() {
  await flush()
  await act(async () => {
    await delay(0)
  })
  await flush()
}

async function renderCard(entry: string) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      <QueryClientProvider client={makeQueryClient()}>
        <MemoryRouter initialEntries={[entry]}>
          <WalletCard />
        </MemoryRouter>
      </QueryClientProvider>,
    )
  })
  await settle()
  return {
    text: () => container.textContent ?? '',
    input: () => container.querySelector('input'),
    unmount: () => act(() => root.unmount()),
  }
}

let rendered: { unmount: () => void } | null = null

describe('wallet — ?topup deep link', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.createWalletTopup.mockRejectedValue(new Error('checkout not available in this suite'))
    resetOrg()
    seedOrg()
  })

  afterEach(() => {
    rendered?.unmount()
    rendered = null
  })

  it('keeps a no-row balance answer null at the row and never reaches the ledger', async () => {
    const { result } = setup('/billing')
    await settle()

    expect(result.current.balanceCents).toBeNull()
    expect(result.current.grantCents).toBe(0)
    expect(fetchBalanceEntries).not.toHaveBeenCalled()
  })

  it('pre-fills the custom amount with the shortfall the link names', async () => {
    const { result } = setup('/billing?topup=19.00')
    await settle()

    expect(result.current.topupPrefill).toEqual({ requestedCents: 1900, cents: 1900, clamped: false })
    expect(result.current.customYuan).toBe('19')
    expect(result.current.customCents).toBe(1900)
  })

  it('clamps a shortfall below the top-up minimum and reports that it clamped', async () => {
    const { result } = setup('/billing?topup=0.50')
    await settle()

    expect(result.current.topupPrefill).toEqual({ requestedCents: 50, cents: TOPUP_MIN_CENTS, clamped: true })
    expect(result.current.customYuan).toBe('10')
    expect(result.current.customCents).toBe(TOPUP_MIN_CENTS)
  })

  it('clamps a shortfall above the top-up maximum and reports that it clamped', async () => {
    const { result } = setup('/billing?topup=60000')
    await settle()

    expect(result.current.topupPrefill).toEqual({ requestedCents: 6_000_000, cents: TOPUP_MAX_CENTS, clamped: true })
    expect(result.current.customYuan).toBe('50000')
    expect(result.current.customCents).toBe(TOPUP_MAX_CENTS)
  })

  it('leaves the manual top-up path untouched when the param is absent', async () => {
    const { result } = setup('/billing')
    await settle()

    expect(result.current.topupPrefill).toBeNull()
    expect(result.current.customYuan).toBe('')
    expect(result.current.customCents).toBeNull()
  })

  it('keeps the Alipay return flow: success/cancel and junk are not amounts', async () => {
    const success = setup('/billing?topup=success')
    await settle()
    expect(success.result.current.topupFlow).toBe('success')
    expect(success.result.current.topupPrefill).toBeNull()
    expect(success.result.current.customYuan).toBe('')

    const junk = setup('/billing?topup=abc')
    await settle()
    expect(junk.result.current.topupPrefill).toBeNull()
    expect(junk.result.current.customYuan).toBe('')
    expect(junk.result.current.customCents).toBeNull()
  })

  it('flips pollExpired when the crediting window ends, without new data', async () => {
    vi.useFakeTimers()
    try {
      const { result } = setup('/billing?topup=success')
      await flush()
      expect(result.current.pollExpired).toBe(false)

      act(() => {
        vi.advanceTimersByTime(3 * 60_000 + 1)
      })
      await flush()
      expect(result.current.pollExpired).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('re-enables the top-up buttons once the crediting window expires', async () => {
    vi.useFakeTimers()
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    rendered = { unmount: () => act(() => root.unmount()) }
    try {
      act(() => {
        root.render(
          <QueryClientProvider client={makeQueryClient()}>
            <MemoryRouter initialEntries={['/billing?topup=success']}>
              <WalletCard />
            </MemoryRouter>
          </QueryClientProvider>,
        )
      })
      await flush()
      await act(async () => {
        await delay(0)
      })
      await flush()
      const preset = () =>
        [...container.querySelectorAll('button')].find((b) => (b.textContent ?? '').includes('topupTier(amount=50)'))

      act(() => {
        vi.advanceTimersByTime(1)
      })
      await flush()
      expect(preset()?.disabled).toBe(true)
      expect(container.textContent).toContain('billing.wallet.crediting')

      act(() => {
        vi.advanceTimersByTime(3 * 60_000 + 1)
      })
      await flush()

      expect(container.textContent).toContain('billing.wallet.crediting')
      expect(preset()?.disabled).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('hands the pre-filled amount to the real checkout on a click', async () => {
    const { result } = setup('/billing?topup=19.00')
    await settle()

    act(() => {
      result.current.topup.mutate(result.current.customCents!)
    })
    await settle()

    expect(mocks.createWalletTopup).toHaveBeenCalledWith(
      'org-1',
      expect.objectContaining({ amountCents: 1900 }),
    )
  })

  it('shows where the amount came from, and the amount itself, on the wallet card', async () => {
    const card = await renderCard('/billing?topup=19.00')
    rendered = card

    expect(card.text()).toContain(`billing.wallet.topupPrefillNote(amount=${yuan(1900)})`)
    expect(card.input()?.value).toBe('19')
    expect(card.text()).not.toContain('billing.wallet.topupPrefillClamped')
  })

  it('says out loud when it had to adjust a reminder amount', async () => {
    const card = await renderCard('/billing?topup=0.50')
    rendered = card

    expect(card.text()).toContain(`billing.wallet.topupPrefillNote(amount=${yuan(TOPUP_MIN_CENTS)})`)
    expect(card.text()).toContain(
      `billing.wallet.topupPrefillClamped(requested=${yuan(50)},min=${yuan(TOPUP_MIN_CENTS)},max=${yuan(TOPUP_MAX_CENTS)})`,
    )
  })

  it('renders the plain wallet when no link brought the customer here', async () => {
    const card = await renderCard('/billing')
    rendered = card

    expect(card.text()).not.toContain('billing.wallet.topupPrefillNote')
    expect(card.input()?.value).toBe('')
  })
})

describe('safeCheckoutTarget — checkout redirect allowlist (REACT-REDIRECT-001)', () => {
  it('accepts console-relative paths and absolute https URLs', () => {
    expect(safeCheckoutTarget('/billing?topup=success')).toBe('/billing?topup=success')
    expect(safeCheckoutTarget('https://mclient.alipay.com/cashier?x=1')).toBe(
      'https://mclient.alipay.com/cashier?x=1',
    )
  })

  it('refuses active schemes, protocol-relative URLs, and cleartext absolutes', () => {
    expect(safeCheckoutTarget('javascript:alert(1)')).toBeNull()
    expect(safeCheckoutTarget('//evil.example/steal')).toBeNull()
    expect(safeCheckoutTarget('http://evil.example/steal')).toBeNull()
    expect(safeCheckoutTarget('not a url')).toBeNull()
  })
})
