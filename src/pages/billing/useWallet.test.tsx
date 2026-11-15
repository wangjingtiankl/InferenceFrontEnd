// `?topup=<amount>` — the refill reminder's action (backlog 31's "recurring
// reminder with a payment link") landing on the console's top-up page.
//
// The SAME query param already carries the Alipay return flow's success/cancel
// sentinels, so this pins the three-way split: a positive number pre-fills the
// custom amount (clamped to the page's own ¥10..¥50,000 window, and the clamp
// is stated rather than swallowed), the sentinels keep their flow, and absence
// leaves the manual form exactly as it was.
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
  // The real module stays real (the locale store calls initReactI18next); only
  // the hook is stubbed, to echo keys with their interpolated params — so an
  // assertion can name both the string shown and the figures it was handed.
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
  // Only the checkout is stubbed — the balance read belongs to resources/
  // contracts since the GET /balances convergence (one owner for the answer).
  const actual = await vi.importActual<Record<string, unknown>>('@/lib/resources/billing')
  return {
    ...actual,
    createWalletTopup: mocks.createWalletTopup,
  }
})

vi.mock('@/lib/resources/contracts', async () => {
  // contractsKeys must stay real — the hook builds its balance/entries query
  // keys with them; only the network reads are stubbed. The balance stub is
  // the NO-ROW answer on purpose: the wire's {balance:null, grantCents} state
  // (a valid state, NOT a 404) is what the whole flow below runs against.
  const actual = await vi.importActual<Record<string, unknown>>('@/lib/resources/contracts')
  return {
    ...actual,
    fetchBalance: vi.fn(async () => ({ balance: null, grantCents: 0 })),
    fetchBalanceEntries: vi.fn(async () => []),
  }
})

const yuan = (cents: number) => formatPrice(cents / 100)

/** Route the hook (or a component) through the console's own providers. */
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

/**
 * Settle the query layer. `flush()` only drains microtasks, while TanStack
 * batches its observer notifications onto a macrotask, so the balance query of
 * a freshly-rendered component can still be pending after it returns.
 */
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
  // The card gates its body on the balance query: the amount field and the
  // pre-fill note only exist once it has resolved.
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
    // The checkout stub FAILS on purpose: a resolving checkout would make the
    // mutation navigate the jsdom window, and this suite wants to observe what
    // the click requests, not where a redirect would land.
    mocks.createWalletTopup.mockRejectedValue(new Error('checkout not available in this suite'))
    resetOrg()
    seedOrg()
  })

  afterEach(() => {
    rendered?.unmount()
    rendered = null
  })

  // The GET /balances convergence (one owner in resources/contracts): the
  // wire's no-row answer is `{balance:null, grantCents}` — the ROW is null, the
  // answer object is not. Every truthy gate reads the ROW, or a no-row answer
  // would fire /balances/undefined/entries — tsc cannot catch that flip.
  it('keeps a no-row balance answer null at the row and never reaches the ledger', async () => {
    const { result } = setup('/billing')
    await settle()

    // No row → no invented figure; the grant field still flows through the answer.
    expect(result.current.balanceCents).toBeNull()
    expect(result.current.grantCents).toBe(0)
    // The ledger query is gated on the row (`!!balance.data?.balance`) — it
    // stays shut here, so the fetcher is never handed a nonexistent id.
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
    // The amount is inside the window: nothing was adjusted, so nothing claims
    // it was.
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
