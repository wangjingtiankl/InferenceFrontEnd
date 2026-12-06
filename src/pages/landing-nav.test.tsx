import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { flush } from '@/test/testkit'
import { Landing } from './Landing'
import { useAuth } from '@/stores/auth'
import type * as AnnouncementsModule from '@/lib/resources/announcements'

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

vi.mock('@/lib/resources/announcements', async (importOriginal) => {
  const actual = await importOriginal<typeof AnnouncementsModule>()
  return { ...actual, fetchPublicAnnouncements: vi.fn(async () => []) }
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

const mounted: Array<() => void> = []

async function mountAt(path: string) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Landing />
      </MemoryRouter>
    </QueryClientProvider>
  )
  act(() => {
    root.render(tree)
  })
  await flush()
  await act(async () => {})
  const unmount = () =>
    act(() => {
      root.unmount()
      container.remove()
    })
  mounted.push(unmount)
  return {
    unmount,
    hrefs: () => [...container.querySelectorAll('a')].map((a) => a.getAttribute('href')),
  }
}

beforeEach(() => {
  sessionStorage.clear()
  act(() => {
    useAuth.setState({ user: null, refresh: async () => {} } as never)
  })
})

afterEach(() => {
  while (mounted.length) mounted.pop()!()
  sessionStorage.clear()
})

describe('Landing 导航路由入口', () => {
  it('/docs 在导航与页脚各有一个出口，且按当前语言落 /docs 或 /en/docs', async () => {
    for (const [path, expected] of [['/', '/docs'], ['/en', '/en/docs']] as const) {
      const { hrefs } = await mountAt(path)
      const docs = hrefs().filter((h) => h === '/docs' || h === '/en/docs')
      expect(docs, `${path} 的 /docs 出口数不为 2`).toEqual([expected, expected])
    }
  })

  it('受保护控制台路由仍无匿名可点元素', async () => {
    for (const path of ['/', '/en']) {
      const { hrefs } = await mountAt(path)
      expect(hrefs().join(' '), `${path} 仍有指向控制台的可点元素`).not.toMatch(/^\/(?:en\/)?dashboard$/)
    }
  })

  it('分节锚点仍是裸 hash 链接 —— 交给浏览器原生滚动', async () => {
    const { hrefs } = await mountAt('/en')
    for (const id of ['#mechanism', '#compare', '#pricing', '#faq']) expect(hrefs()).toContain(id)
  })

  it('页脚产品列覆盖 LANDING_SECTIONS 的分节锚点', async () => {
    const { hrefs } = await mountAt('/en')
    for (const id of ['#sovereignty', '#mechanism', '#compare', '#pricing', '#faq']) {
      expect(hrefs()).toContain(id)
    }
    expect(hrefs()).not.toContain('#closing')
  })
})
