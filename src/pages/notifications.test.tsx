import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { makeQueryClient, seedOrg, resetOrg, flush } from '@/test/testkit'
import { Notifications } from './Notifications'
import { formatRelativeTimeLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import type { InboxStatus, Notification } from '@/lib/resources/notifications'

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

const state = vi.hoisted(() => ({
  items: [] as unknown[],
  readCalls: [] as Array<[string, string]>,
  readAllCalls: [] as string[],
  archiveCalls: [] as Array<[string, string]>,
  pageSize: 50,
  calls: [] as Array<{ cursor?: string; status?: string }>,
  gate: null as null | Promise<void>,
}))

const unreadTotalOf = () =>
  state.items.filter((i) => (i as Notification).readAt === null && (i as Notification).archivedAt === null)
    .length

vi.mock('@/lib/resources/notifications', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/notifications')>()
  return {
    ...actual,
    fetchInbox: vi.fn(
      async (_orgId: string, params?: { status?: InboxStatus; cursor?: string }) => {
        const all = state.items as Notification[]
        const status = params?.status ?? 'all'
        const items = all.filter((i) => {
          if (status === 'unread') return i.readAt === null && i.archivedAt === null
          if (status === 'read') return i.readAt !== null && i.archivedAt === null
          if (status === 'archived') return i.archivedAt !== null
          return true
        })
        const start = params?.cursor ? items.findIndex((i) => i.id === params.cursor) + 1 : 0
        const page = items.slice(start, start + state.pageSize)
        const nextCursor = start + state.pageSize < items.length ? (page[page.length - 1]?.id ?? null) : null
        state.calls.push({ cursor: params?.cursor, status })
        if (params?.cursor && state.gate) await state.gate
        return {
          inbox: page,
          nextCursor,
          unreadTotal: unreadTotalOf(),
        }
      },
    ),
    markNotificationRead: vi.fn(async (orgId: string, notificationId: string) => {
      state.readCalls.push([orgId, notificationId])
      const found = state.items.find((i) => (i as Notification).id === notificationId) as Notification | undefined
      if (found) found.readAt = '2026-09-25T12:00:00.000Z'
      return { read: true }
    }),
    markAllNotificationsRead: vi.fn(async (orgId: string) => {
      state.readAllCalls.push(orgId)
      let marked = 0
      for (const i of state.items as Notification[]) {
        if (i.readAt === null && i.archivedAt === null) {
          i.readAt = '2026-09-25T12:00:00.000Z'
          marked += 1
        }
      }
      return { read: marked }
    }),
    archiveNotification: vi.fn(async (orgId: string, notificationId: string) => {
      state.archiveCalls.push([orgId, notificationId])
      const found = state.items.find((i) => (i as Notification).id === notificationId) as Notification | undefined
      if (found) found.archivedAt = '2026-09-25T13:00:00.000Z'
      return { archived: 1 }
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

let location: { pathname: string; search: string } | null = null
function LocationProbe() {
  const loc = useLocation()
  location = { pathname: loc.pathname, search: loc.search }
  return null
}

const mounted: Array<() => void> = []

function mount(entry = '/notifications') {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter initialEntries={[entry]}>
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
  state.readAllCalls = []
  state.archiveCalls = []
  state.pageSize = 50
  state.calls = []
  state.gate = null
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
      eventType: 'deployments.deployment.ready',
      sourceModule: 'observability',
      sourceId: 'deployment:dep_qwentest0000000000000',
      title: 'Deployment ready',
      body: 'qwen-test is ready on A100-80G×1.',
      data: { actionUrl: '/deployments/dep_qwentest0000000000000' },
      readAt: '2026-09-25T00:00:00.000Z',
      createdAt: new Date(Date.now() - 7200_000).toISOString(),
    })
    state.items = [unread, read]

    const { container, text } = mount()
    await settle()

    const shown = text()
    expect(shown).toContain('notifications.title')
    expect(container.querySelectorAll('li')).toHaveLength(2)
    expect(shown).toContain('Top up ¥19.00 to cover the next billing cycle')
    expect(shown).toContain('Your drawable pool is ¥5.00')
    expect(shown).toContain('Deployment ready')
    expect(shown).toContain('qwen-test is ready on A100-80G×1.')
    expect(shown).toContain('notifications.unread')
    expect(shown).toContain('notifications.read')
    expect(shown).toContain('notifications.unreadCount(count=1)')
    const relative = formatRelativeTimeLocale(unread.createdAt, useLocale.getState().locale)
    expect(shown).toContain(relative.label)
    expect(shown).not.toContain('common.errorTitle')

    const links = [...container.querySelectorAll('a')]
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/billing?topup=19.00',
      '/deployments/dep_qwentest0000000000000',
    ])
    expect([...container.querySelectorAll('button')].filter((b) => (b.textContent ?? '').includes('notifications.markRead'))).toHaveLength(1)
  })

  it('honours ?status=read — only read notices show and the read fetch goes out', async () => {
    state.items = [
      notice({ id: 'ntf_unread_one' }),
      notice({
        id: 'ntf_read_one',
        title: 'Deployment ready',
        readAt: '2026-09-25T00:00:00.000Z',
      }),
    ]

    const { container, text } = mount('/notifications?status=read')
    await settle()

    expect(state.calls.length).toBeGreaterThan(0)
    expect(state.calls.every((c) => c.status === 'read')).toBe(true)
    expect(container.querySelectorAll('li')).toHaveLength(1)
    expect(text()).toContain('Deployment ready')
    expect(text()).not.toContain('Top up ¥19.00 to cover the next billing cycle')
    const readFilter = buttonByText(container, 'notifications.filters.read')
    expect(readFilter?.getAttribute('aria-pressed')).toBe('true')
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

    expect(state.readCalls).toEqual([['org-1', 'ntf_poolreminder']])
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

    expect(location).toEqual({ pathname: '/billing', search: '?topup=19.00' })
  })

  it('marks everything read through the bulk route, not a per-item loop', async () => {
    state.items = [notice(), notice({ id: 'ntf_two' }), notice({ id: 'ntf_three', readAt: '2026-09-20T00:00:00.000Z' })]

    const { container, text } = mount()
    await settle()
    expect(text()).toContain('notifications.unreadCount(count=2)')

    const markAll = buttonByText(container, 'notifications.markAllRead')
    expect(markAll).not.toBeNull()
    await act(async () => {
      markAll!.click()
    })
    await settle()

    expect(state.readAllCalls).toEqual(['org-1'])
    expect(state.readCalls).toEqual([])
    expect(text()).toContain('notifications.unreadCount(count=0)')
    expect(buttonByText(container, 'notifications.markAllRead')).toBeNull()
  })

  it('archives a notice — it leaves the unread set and the archived filter shows it', async () => {
    state.items = [notice()]

    const { container, text } = mount()
    await settle()

    const archive = buttonByText(container, 'notifications.archive')
    expect(archive).not.toBeNull()
    await act(async () => {
      archive!.click()
    })
    await settle()

    expect(state.archiveCalls).toEqual([['org-1', 'ntf_poolreminder']])
    expect(text()).toContain('notifications.unreadCount(count=0)')
    expect(text()).toContain('notifications.filters.archived')
    expect(buttonByText(container, 'notifications.markRead')).toBeNull()
    expect(buttonByText(container, 'notifications.archive')).toBeNull()
  })

  it('walks the keyset — load more appends page 2 until nextCursor is null', async () => {
    state.pageSize = 2
    state.items = [1, 2, 3, 4, 5].map((n) =>
      notice({ id: `ntf_${n}`, title: `Notice ${n}`, readAt: '2026-09-20T00:00:00.000Z' }),
    )

    const { container, text } = mount()
    await settle()
    expect(container.querySelectorAll('li')).toHaveLength(2)
    expect(text()).not.toContain('Notice 3')

    const more = buttonByText(container, 'notifications.loadMore')
    expect(more).not.toBeNull()
    await act(async () => {
      more!.click()
    })
    await settle()
    expect(container.querySelectorAll('li')).toHaveLength(4)
    expect(text()).toContain('Notice 4')

    await act(async () => {
      buttonByText(container, 'notifications.loadMore')!.click()
    })
    await settle()
    expect(container.querySelectorAll('li')).toHaveLength(5)
    expect(text()).toContain('Notice 5')
    expect(buttonByText(container, 'notifications.loadMore')).toBeNull()
  })

  it('drops a page whose walk changed under it — another filter never lands under this header', async () => {
    state.pageSize = 2
    state.items = [
      notice({ id: 'ntf_pending_1', title: 'Pending one' }),
      notice({ id: 'ntf_pending_2', title: 'Pending two' }),
      notice({ id: 'ntf_settled_1', title: 'Settled one', readAt: '2026-09-20T00:00:00.000Z' }),
      notice({ id: 'ntf_settled_2', title: 'Settled two', readAt: '2026-09-20T00:00:00.000Z' }),
    ]

    const { container, text } = mount()
    await settle()
    expect(container.querySelectorAll('li')).toHaveLength(2)

    const gate = Promise.withResolvers<void>()
    state.gate = gate.promise
    await act(async () => {
      buttonByText(container, 'notifications.loadMore')!.click()
    })
    await flush()

    await act(async () => {
      buttonByText(container, 'notifications.filters.unread')!.click()
    })
    await settle()

    expect(container.querySelectorAll('li')).toHaveLength(2)
    expect(text()).toContain('Pending one')

    await act(async () => {
      gate.resolve()
    })
    await settle()

    expect(container.querySelectorAll('li')).toHaveLength(2)
    expect(text()).not.toContain('Settled one')
  })
})
