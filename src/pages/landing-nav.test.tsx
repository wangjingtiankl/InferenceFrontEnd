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
        o?.returnObjects
          ? k === 'landing.hero.supportedModels'
            ? ['Qwen', 'DeepSeek']
            : []
          : o
            ? `${k}(${Object.entries(o).map(([n, v]) => `${n}=${String(v)}`).join(',')})`
            : k,
      i18n: { language: 'en' },
    }),
  }
})

vi.mock('@/lib/resources/announcements', async (importOriginal) => {
  const actual = await importOriginal<typeof AnnouncementsModule>()
  return { ...actual, fetchPublicAnnouncements: vi.fn(async () => []) }
})

vi.mock('@/components/DemoVideoModal', () => ({ DemoVideoModal: () => null }))
vi.mock('@/components/ContactModal', () => ({ ContactModal: () => null }))
vi.mock('@/components/ui/theme-toggle', () => ({ ThemeToggle: () => null }))
vi.mock('@/components/LanguageSwitch', () => ({
  LanguageSwitch: () => <button type="button" data-testid="language-switch" aria-label="language-switch" />,
}))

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
    container,
    unmount,
    hrefs: () => [...container.querySelectorAll('a')].map((a) => a.getAttribute('href')),
  }
}

beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn()
  sessionStorage.clear()
  act(() => {
    useAuth.setState({ user: null, refresh: async () => {} } as never)
  })
})

afterEach(() => {
  while (mounted.length) mounted.pop()!()
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
  sessionStorage.clear()
})

describe('Landing 导航路由入口', () => {
  it.each([['/', ''], ['/en', '/en']])('%s 顶部导航和页面链接按当前语言打开独立页面', async (path, prefix) => {
    const { container, hrefs } = await mountAt(path)
    const nav = [...container.querySelectorAll('header nav a')].map(link => link.getAttribute('href'))
    expect(nav).toEqual([path, ...['product', 'solutions', 'pricing', 'docs', 'enterprise'].map(id => `${prefix}/${id}`)])
    expect(container.querySelector('header nav a[aria-current="page"]')?.getAttribute('href')).toBe(path)
    expect(hrefs()).toContain(`${prefix}/docs?case=contracts#api`)
    expect(hrefs()).toContain(`${prefix}/enterprise#sovereignty`)
  })

  it('首页滚动到部署与归属后直接收尾，试验规划和采购问题留在独立页面', async () => {
    const { container } = await mountAt('/')
    expect([...container.querySelectorAll('main > section')].map(section => section.id)).toEqual(['hero', 'examples', 'workflow', 'evaluation', 'guide', 'closing'])
    expect(container.querySelector('main :is(#plan,#faq,#resources,#pricing,#trial)')).toBeNull()
  })

  it('受保护控制台路由仍无匿名可点元素', async () => {
    for (const path of ['/', '/en']) {
      const { hrefs } = await mountAt(path)
      expect(hrefs().some(href => /^\/(?:en\/)?dashboard(?:[?#]|$)/.test(href ?? ''))).toBe(false)
    }
  })

  it('旧盲测链接保留行业与题号并打开对应题', async () => {
    const { container } = await mountAt('/en?case=finance&q=2#trial')
    expect(container.querySelector('#trial')?.textContent).toContain('landing.trial.finance.loss.question')
    expect(container.querySelector('#hero')).toBeNull()
  })

  it('桌面端顶栏可切语言，支持的模型在产品概览中直接可读且没有重复', async () => {
    const { container } = await mountAt('/')
    const header = container.querySelector('header')!
    expect(header.querySelector('[data-testid="language-switch"]')).not.toBeNull()

    expect([...container.querySelectorAll('#workflow #models .landing-marquee-group:not([aria-hidden]) .landing-marquee-brand > span:last-child')].map(el => el.textContent)).toEqual(['Qwen', 'DeepSeek'])
  })

  it('英文页脚可打开实测记录和采购问题', async () => {
    const { container } = await mountAt('/en')
    expect(container.querySelector('footer a[href="/en/research"]')).not.toBeNull()
    expect(container.querySelector('footer a[href="/en/pricing#faq"]')).not.toBeNull()
  })
})
