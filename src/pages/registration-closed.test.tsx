import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { flush, flushTask } from '@/test/testkit'
import { useAuth } from '@/stores/auth'
import type * as ConstantsModule from '@/lib/constants'
import type * as AnnouncementsModule from '@/lib/resources/announcements'
import { fetchPublicAnnouncements, type PublicAnnouncement } from '@/lib/resources/announcements'
import { Register } from './Register'
import { Login } from './Login'
import { Landing } from './Landing'

vi.mock('@/lib/constants', async (importOriginal) => {
  const actual = await importOriginal<typeof ConstantsModule>()
  return { ...actual, REGISTRATION_CLOSED: true }
})

vi.mock('@/lib/resources/announcements', async (importOriginal) => {
  const actual = await importOriginal<typeof AnnouncementsModule>()
  return { ...actual, fetchPublicAnnouncements: vi.fn(async () => []) }
})

vi.mock('@/components/StreamAmbience', () => ({ StreamAmbience: () => null }))
vi.mock('@/components/ClosedLoopFigure', () => ({ ClosedLoopFigure: () => null }))
vi.mock('@/components/DemoVideoModal', () => ({ DemoVideoModal: () => null }))
vi.mock('@/components/ContactModal', () => ({ ContactModal: () => null }))
vi.mock('@/components/ui/theme-toggle', () => ({ ThemeToggle: () => null }))
vi.mock('@/components/LanguageSwitch', () => ({ LanguageSwitch: () => null }))

if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as never
}

const mounted: Array<() => void> = []

async function mountAt(path: string, element: ReactElement) {
  await i18n.changeLanguage('zh')
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        {element}
      </MemoryRouter>
    </QueryClientProvider>
  )
  act(() => {
    root.render(tree)
  })
  await flush()
  await flushTask()
  const unmount = () =>
    act(() => {
      root.unmount()
      container.remove()
    })
  mounted.push(unmount)
  return {
    unmount,
    text: () => container.textContent ?? '',
    inputs: () => container.querySelectorAll('input'),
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

describe('注册关闭时控制台不再承诺一条走不通的路', () => {
  it('/register 只渲染关闭提示，不渲染表单，并给出登录的出口', async () => {
    const page = await mountAt('/register', <Register />)

    expect(page.text()).toContain('注册暂未开放')
    expect(page.inputs().length, '注册关闭时不该还挂着输入框').toBe(0)
    expect(page.text()).not.toContain('发送验证码')
    expect(page.hrefs(), '提示里要有一条去登录的路').toContain('/login')
  })

  it('/login 照常有表单 —— 关的是注册，不是登录', async () => {
    const page = await mountAt('/login', <Login />)

    expect(page.inputs().length, '登录表单必须还在').toBeGreaterThan(0)
    expect(page.text()).toContain('发送验证码')
    expect(page.text()).not.toContain('创建账户')
    expect(page.text()).toContain('注册暂未开放')
    expect(page.hrefs()).not.toContain('/register')
  })

  it('落地页没有 /register 的可点出口，主 CTA 承接微信咨询且不推拉新促销', async () => {
    const page = await mountAt('/', <Landing />)

    expect(page.hrefs(), '落地页仍在承诺注册').not.toContain('/register')
    expect(page.text()).toContain('当前限量邀请开放中')
    expect(page.text()).toContain('预约开通 · 微信咨询')
    expect(page.text()).not.toContain('邀请好友')
    expect(page.text()).not.toContain('首充等额送')
  })

  it('注册关闭时动态促销公告不能盖住邀请制提示', async () => {
    vi.mocked(fetchPublicAnnouncements).mockResolvedValueOnce([
      {
        id: 'ann_promo',
        kind: 'activity',
        pinned: true,
        titleZh: '首充返现',
        bodyZh: '限时活动',
        titleEn: 'Top-up match',
        bodyEn: 'Limited offer',
        actionUrl: null,
        startsAt: null,
        endsAt: null,
        createdAt: '2026-12-01T00:00:00.000Z',
      } satisfies PublicAnnouncement,
    ])
    const page = await mountAt('/', <Landing />)

    expect(page.text()).toContain('当前限量邀请开放中')
    expect(page.text()).not.toContain('首充返现')
    expect(page.text()).not.toContain('限时活动')
  })
})
