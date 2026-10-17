// Landing 常驻导航（顶栏 + 移动端抽屉）的路由入口 — /docs 走 PublicLink，
// /en/* 下必须落到 /en/docs（整页重载 + 中文页是 hreflang/og 前提被破坏的现场）。
// 事故形态：导航项是裸 <a href="/docs">，与页脚同一目标写法不一致，
// 英文变体路由 /en/docs 已注册（App.tsx）却永远走不到。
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

// 公告接口不进 jsdom — 置空即走静态兜底文案，本套只关心导航链接。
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
  // act(async) 的隐式 await 已排空微任务队列 —— 公告查询的 settle 不需要额外定时器。
  await flush()
  await act(async () => {})
  const unmount = () =>
    act(() => {
      root.unmount()
      container.remove()
    })
  mounted.push(unmount)
  // 顶栏与移动端抽屉共用同一份 NAV_LINKS — 抽屉挂载即渲染，两个 href 一起取。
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
  it('zh 落地页的 API 规范指向 /docs（与页脚同一目标）', async () => {
    const { hrefs } = await mountAt('/')
    expect(hrefs()).toContain('/docs')
    expect(hrefs()).not.toContain('/en/docs')
  })

  it('英文变体下 API 规范指向 /en/docs —— 不把英文读者扔进中文页', async () => {
    const { hrefs } = await mountAt('/en')
    expect(hrefs()).toContain('/en/docs')
    expect(hrefs()).not.toContain('/docs')
  })

  it('分节锚点仍是裸 hash 链接 —— 交给浏览器原生滚动', async () => {
    const { hrefs } = await mountAt('/en')
    for (const id of ['#features', '#pricing', '#proof']) expect(hrefs()).toContain(id)
  })
})
