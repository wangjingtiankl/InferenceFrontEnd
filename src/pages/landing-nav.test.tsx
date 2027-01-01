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

async function openResource(container: HTMLElement, id: string) {
  const link = container.querySelector<HTMLAnchorElement>(`.ridge-more a[href="#${id}"]`)!
  const question = link.closest('details')!
  if (!question.open) await act(async () => question.querySelector('summary')!.click())
  link.addEventListener('click', event => event.preventDefault(), { once: true })
  await act(async () => link.click())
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
  it.each([['/', '/docs'], ['/en', '/en/docs']])('%s 的导航、API 说明与页脚按当前语言打开文档', async (path, expected) => {
    const { container, hrefs } = await mountAt(path)
    await openResource(container, 'api')
    expect(container.querySelector('#landing-resources a[href$="/docs"]')?.getAttribute('href')).toBe(expected)
    const docs = hrefs().filter(h => h === '/docs' || h === '/en/docs')
    expect(docs).toEqual([expected, expected, expected])
  })

  it('查看接入资料后返回，保留原问题并收起详情', async () => {
    const { container } = await mountAt('/')
    await openResource(container, 'api')
    expect(container.querySelector<HTMLSelectElement>('#resource-nav select')?.value).toBe('api')
    const back = container.querySelector<HTMLAnchorElement>('#resource-nav a')!
    back.addEventListener('click', event => event.preventDefault(), { once: true })
    await act(async () => back.click())
    expect(container.querySelector('#landing-resources #api')).toBeNull()
    expect(container.querySelector<HTMLElement>('#resources')?.hidden).toBe(false)
    expect(container.querySelector('#resources details[open] a[href="#api"]')).not.toBeNull()
  })

  it('受保护控制台路由仍无匿名可点元素', async () => {
    for (const path of ['/', '/en']) {
      const { hrefs } = await mountAt(path)
      expect(hrefs().some(href => /^\/(?:en\/)?dashboard(?:[?#]|$)/.test(href ?? ''))).toBe(false)
    }
  })

  it('分节锚点仍是裸 hash 链接 —— 交给浏览器原生滚动', async () => {
    const { hrefs } = await mountAt('/en')
    for (const id of ['#mechanism', '#compare', '#pricing', '#faq']) expect(hrefs()).toContain(id)
  })

  it('桌面端顶栏首屏就有语言切换，模型家族栏首尾品牌不被渐隐遮罩裁切', async () => {
    const { container } = await mountAt('/')
    const header = container.querySelector('header')!
    expect(header.querySelector('[data-testid="language-switch"]')).not.toBeNull()

    await openResource(container, 'models')
    const viewport = container.querySelector('.landing-marquee-viewport--inset')
    expect(viewport).not.toBeNull()
    const groups = container.querySelectorAll('.landing-marquee-group--inset')
    expect(groups).toHaveLength(2)
    expect(groups[0]?.textContent).toContain('Qwen')
    expect(groups[0]?.textContent).toContain('DeepSeek')
  })

  it('页脚产品列覆盖 LANDING_SECTIONS 的分节锚点', async () => {
    const { hrefs } = await mountAt('/en')
    for (const id of ['#sovereignty', '#mechanism', '#compare', '#pricing', '#delivery', '#faq']) {
      expect(hrefs()).toContain(id)
    }
    expect(hrefs()).not.toContain('#closing')
  })
})
