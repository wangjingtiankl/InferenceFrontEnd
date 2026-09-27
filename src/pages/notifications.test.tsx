// Notifications inbox — the console surface that makes a delivered notice
// readable (and its `data.actionUrl` clickable). Rendered through the console's
// own providers, with the resource fetchers stubbed at the network seam and
// i18n echoing keys, so assertions target keys and the notice's own copy.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { makeQueryClient, seedOrg, resetOrg, flush } from './testkit'
import { Notifications } from './Notifications'
import { formatRelativeTimeLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import type { Notification } from '@/lib/resources/notifications'

vi.mock('react-i18next', async () => {
  // The real module stays real (the locale store calls initReactI18next); only
  // the hook is stubbed, to echo keys with their interpolated params — so an
  // assertion can name the string shown AND the figure it was handed.
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (k: string, o?: Record<string, unknown>) =>
        o ? `${k}(${Object.entries(o).map(([n, v]) => `${n}=${String(v)}`).join(',')})` : k,
    }),
  }
})

const state = vi.hoisted(() => ({
  items: [] as unknown[],
  readCalls: [] as Array<[string, string]>,
}))

vi.mock('@/lib/resources/notifications', async (importOriginal) => {
  // The key factory and `notificationActionPath` stay real — the page builds
  // its query key with them and derives the action through them; only the two
  // network calls are stubbed.
  const actual = await importOriginal<typeof import('@/lib/resources/notifications')>()
  return {
    ...actual,
    fetchInbox: vi.fn(async () => ({
      inbox: state.items,
      nextCursor: null,
      // Mirrors the hub: the org-wide unread count (read_at IS NULL AND
      // archived_at IS NULL), not a page statistic.
      unreadTotal: state.items.filter((i) => (i as Notification).readAt === null && (i as Notification).archivedAt === null).length,
    })),
    markNotificationRead: vi.fn(async (orgId: string, notificationId: string) => {
      state.readCalls.push([orgId, notificationId])
      // Mirrors the backend: the POST flips read_at, the next list read shows it.
      const found = state.items.find((i) => (i as Notification).id === notificationId) as Notification | undefined
      if (found) found.readAt = '2026-09-25T12:00:00.000Z'
      return { read: true }
    }),
  }
})

function notice(overrides: Partial<Notification> = {}): Notification {
  return {
    id: 'ntf_poolreminder',
    orgId: 'org-1',
    userId: 'usr-1',
    eventType: 'billing.pool_reminder',
    sourceModule: 'contract-settlement',
    sourceId: 'pool-reminder:1',
    category: 'system',
    priority: 'high',
    title: 'Top up ¥19.00 to cover the next billing cycle',
    body: 'Your drawable pool is ¥5.00 — prepaid balance ¥2.00 plus promotional grant ¥3.00.',
    data: { actionUrl: '/billing?topup=19.00', shortfallCents: 1900 },
    actorId: null,
    locale: null,
    readAt: null,
    archivedAt: null,
    failedAt: null,
    expiresAt: null,
    createdAt: new Date(Date.now() - 3600_000).toISOString(),
    ...overrides,
  }
}

/** Captures the router's current location so a link click can be asserted. */
let location: { pathname: string; search: string } | null = null
function LocationProbe() {
  const loc = useLocation()
  location = { pathname: loc.pathname, search: loc.search }
  return null
}

const mounted: Array<() => void> = []

function mount() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter initialEntries={['/notifications']}>
        <LocationProbe />
        <Notifications />
      </MemoryRouter>
    </QueryClientProvider>
  )
  act(() => {
    root.render(tree)
  })
  const unmount = () =>
    act(() => {
      root.unmount()
      container.remove()
    })
  mounted.push(unmount)
  return {
    container,
    text: () => container.textContent ?? '',
    unmount,
  }
}

// flush() drains microtasks; one macrotask round inside act lets TanStack's
// deferred observer notifications commit the post-resolution render.
async function settle() {
  await flush()
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
}

function buttonByText(container: HTMLElement, needle: string): HTMLButtonElement | null {
  return (
    [...container.querySelectorAll('button')].find((b) => (b.textContent ?? '').includes(needle)) ?? null
  )
}

beforeEach(() => {
  state.items = []
  state.readCalls = []
  location = null
  localStorage.clear()
  resetOrg()
  seedOrg()
})

afterEach(() => {
  while (mounted.length) mounted.pop()!()
  localStorage.clear()
})

describe('Notifications inbox', () => {
  it('renders the notices with their copy, relative time and read state', async () => {
    const unread = notice()
    const read = notice({
      id: 'ntf_deploy',
      eventType: 'deployment.ready',
      sourceModule: 'deployment-lifecycle',
      sourceId: 'deployment-ready:qwen-test',
      title: 'Deployment ready',
      body: 'qwen-test is ready on A100-80G×1.',
      data: null,
      readAt: '2026-09-25T00:00:00.000Z',
      createdAt: new Date(Date.now() - 7200_000).toISOString(),
    })
    state.items = [unread, read]

    const { container, text } = mount()
    await settle()

    const shown = text()
    expect(shown).toContain('notifications.title')
    // List render: both notices, title and body of each.
    expect(container.querySelectorAll('li')).toHaveLength(2)
    expect(shown).toContain('Top up ¥19.00 to cover the next billing cycle')
    expect(shown).toContain('Your drawable pool is ¥5.00')
    expect(shown).toContain('Deployment ready')
    expect(shown).toContain('qwen-test is ready on A100-80G×1.')
    // Read state is visible per item, and the count is what the header says.
    expect(shown).toContain('notifications.unread')
    expect(shown).toContain('notifications.read')
    expect(shown).toContain('notifications.unreadCount(count=1)')
    // Relative time, rendered through the console's own formatter.
    const relative = formatRelativeTimeLocale(unread.createdAt, useLocale.getState().locale)
    expect(shown).toContain(relative.label)
    // Not the route error boundary.
    expect(shown).not.toContain('common.errorTitle')

    // Only the item that HAS an action renders a link — the copy-only notice
    // renders with none (no dead button).
    const links = [...container.querySelectorAll('a')]
    expect(links).toHaveLength(1)
    expect(links[0]!.getAttribute('href')).toBe('/billing?topup=19.00')
    // Only the unread item offers the read action.
    expect([...container.querySelectorAll('button')].filter((b) => (b.textContent ?? '').includes('notifications.markRead'))).toHaveLength(1)
  })

  it('renders the empty state when the inbox has nothing', async () => {
    const { container, text } = mount()
    await settle()

    expect(text()).toContain('notifications.empty')
    expect(text()).toContain('notifications.emptyDesc')
    expect(container.querySelectorAll('li')).toHaveLength(0)
    expect(text()).not.toContain('common.errorTitle')
  })

  it('marks a notice read through the backend and re-reads it as read', async () => {
    state.items = [notice()]

    const { container, text } = mount()
    await settle()
    expect(text()).toContain('notifications.unreadCount(count=1)')

    const mark = buttonByText(container, 'notifications.markRead')
    expect(mark).not.toBeNull()
    await act(async () => {
      mark!.click()
    })
    await settle()

    // The POST went to the org-scoped read route with THIS notice's id…
    expect(state.readCalls).toEqual([['org-1', 'ntf_poolreminder']])
    // …and the inbox reflects the new state: read, no mark button, nothing unread.
    expect(text()).toContain('notifications.unreadCount(count=0)')
    expect(text()).toContain('notifications.read')
    expect(buttonByText(container, 'notifications.markRead')).toBeNull()
  })

  it('navigates to the action the notice carries', async () => {
    state.items = [notice()]

    const { container } = mount()
    await settle()

    const link = container.querySelector('a')!
    expect(link.getAttribute('href')).toBe('/billing?topup=19.00')
    await act(async () => {
      link.click()
    })
    await settle()

    // The click lands on the console's top-up page with the pre-fill intact —
    // the reminder's whole point (`useWallet` reads `?topup=` and pre-fills the
    // amount; see billing/useWalletTopupLink.test.tsx).
    expect(location).toEqual({ pathname: '/billing', search: '?topup=19.00' })
  })
})
