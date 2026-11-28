import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { flush } from '@/test/testkit'
import { Landing } from './Landing'
import { SK } from '@/lib/storageKeys'
import { useAuth } from '@/stores/auth'
import type { PublicAnnouncement } from '@/lib/resources/announcements'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (k: string, o?: Record<string, unknown>) =>
        o?.returnObjects ? [] : o ? `${k}(${Object.entries(o).map(([n, v]) => `${n}=${String(v)}`).join(',')})` : k,
      i18n: { language: 'en' },
    }),
  }
})

const state = vi.hoisted(() => ({
  announcements: undefined as PublicAnnouncement[] | undefined,
}))

vi.mock('@/lib/resources/announcements', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/announcements')>()
  return {
    ...actual,
    fetchPublicAnnouncements: vi.fn(async () => state.announcements ?? []),
  }
})

vi.mock('@/components/StreamAmbience', () => ({ StreamAmbience: () => null }))
vi.mock('@/components/DemoVideoModal', () => ({ DemoVideoModal: () => null }))
vi.mock('@/components/ContactModal', () => ({ ContactModal: () => null }))
vi.mock('@/components/ui/theme-toggle', () => ({ ThemeToggle: () => null }))
vi.mock('@/components/LanguageSwitch', () => ({ LanguageSwitch: () => null }))

if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia
}

function entry(overrides: Partial<PublicAnnouncement> = {}): PublicAnnouncement {
  return {
    id: 'ann_launch',
    kind: 'announcement',
    pinned: true,
    titleZh: '平台上线',
    bodyZh: null,
    titleEn: 'Platform launch',
    bodyEn: null,
    actionUrl: null,
    startsAt: null,
    endsAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  } as PublicAnnouncement
}

const mounted: Array<() => void> = []

function mount() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/']}>
        <Landing />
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
  return { container, text: () => container.textContent ?? '', unmount }
}

async function settle() {
  await flush()
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
}

beforeEach(() => {
  state.announcements = undefined
  sessionStorage.clear()
  act(() => {
    useAuth.setState({ user: null, refresh: async () => {} } as never)
  })
})

afterEach(() => {
  while (mounted.length) mounted.pop()!()
  sessionStorage.clear()
})

describe('Landing 公告条', () => {
  it('renders the pinned live announcement with its kind tag and CTA', async () => {
    state.announcements = [entry({ actionUrl: '/docs' })]
    const { container, text } = mount()
    await settle()

    expect(text()).toContain('announcements.kind.announcement')
    expect(text()).toContain('Platform launch')
    const link = [...container.querySelectorAll('a')].find((a) => a.getAttribute('href') === '/docs')
    expect(link).not.toBeUndefined()
    expect(text()).not.toContain('landing.newUserGift')
  })

  it('指向控制台的 actionUrl 不渲染成链接 —— 运营失去深链，但读者不撞死链', async () => {
    state.announcements = [entry({ actionUrl: '/billing?topup=100' })]
    const { container, text } = mount()
    await settle()

    expect(text()).toContain('Platform launch')
    expect([...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))).not.toContain('/billing?topup=100')
    expect([...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))).not.toContain('announcements.cta')
  })

  it('静态兜底只剩赠送与常驻保温两格 ——「支持的模型」那份无源清单已删', async () => {
    state.announcements = []
    const { text } = mount()
    await settle()

    expect(text()).toContain('landing.newUserGift')
    expect(text()).toContain('landing.coldStart')
    expect(text()).not.toContain('landing.supportedModels')
    expect(text()).not.toContain('Platform launch')
  })

  it('persists dismissal by announcement id — a new id reappears', async () => {
    state.announcements = [entry()]
    const first = mount()
    await settle()
    expect(first.text()).toContain('Platform launch')

    const close = [...first.container.querySelectorAll('button')].find(
      (b) => b.getAttribute('aria-label') === 'landing.closeAnnouncement',
    )
    expect(close).not.toBeUndefined()
    await act(async () => {
      close!.click()
    })
    expect(first.text()).not.toContain('Platform launch')
    expect(sessionStorage.getItem(SK.landingAnnouncementClosed)).toBe('ann_launch')

    const second = mount()
    await settle()
    expect(second.text()).not.toContain('Platform launch')
    second.unmount()
    state.announcements = [entry({ id: 'ann_v2', titleEn: 'Second wave' })]
    const third = mount()
    await settle()
    expect(third.text()).toContain('Second wave')
  })
})
