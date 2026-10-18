// Landing 常驻导航（顶栏 + 移动端抽屉）与页脚的可点出口集合。
//
// 事故形态（2026-10-17 修）：`/docs` 的导航项是裸 <a href="/docs">，与页脚同一目标写法
// 不一致，英文变体路由 /en/docs 已注册（App.tsx）却永远走不到。
// 2026-10-18 终态：`/docs` 是顶栏导航里唯一一个公开路由出口，走 PublicLink —— 上面那个
// 事故正是本套第一条断言要挡的（语言前缀必须跟着当前 URL 变）。/calculator 的真出口
// 在块 03 算账盒，不在本套范围。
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
  // 2026-10-18 两度改判的终态：读者要核的东西必须可点。先是撤掉 /docs 的可点元素、
  // 改在首屏与用例卡写纯文本路径（让读者自己抠路径贴地址栏），后判那条是 affordance
  // 断裂 —— 同一页面上 /calculator 有真链接（块 03 算账盒）而 /docs 只有文字，且
  // `/en` 变体与中键新开在纯文本上都不成立。现在 /docs 回到顶栏导航，走 PublicLink。
  it('/docs 有且只有一个可点出口，且按当前语言落 /docs 或 /en/docs', async () => {
    for (const [path, expected] of [['/', '/docs'], ['/en', '/en/docs']] as const) {
      const { hrefs } = await mountAt(path)
      const docs = hrefs().filter((h) => h === '/docs' || h === '/en/docs')
      expect(docs, `${path} 的 /docs 出口数不为 1`).toEqual([expected])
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
    for (const id of ['#mechanism', '#compare', '#pricing']) expect(hrefs()).toContain(id)
  })

  it('页脚产品列是四个分节锚点，与 LANDING_SECTIONS 同一组 id', async () => {
    const { hrefs } = await mountAt('/en')
    for (const id of ['#sovereignty', '#mechanism', '#compare', '#pricing']) {
      expect(hrefs()).toContain(id)
    }
    // 收尾块没有图号，也没有读者需要跳回去的位置 —— 不该出现在锚点列里。
    expect(hrefs()).not.toContain('#closing')
  })
})
