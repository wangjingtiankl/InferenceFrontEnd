// 注册关闭（VITE_REGISTRATION_CLOSED）时控制台的面貌 —— 2026-10-25 的线上事故。
//
// 事故形态（dogfood issue #71）：prod 的后端用 AUTH_REGISTRATION_OPEN=false 关掉了
// /auth/phone/register（403 auth.REGISTRATION_CLOSED），控制台却还在渲染可用的注册
// 表单，落地页顶栏与页脚也还挂着「注册」入口 —— 客户填完表、拿到验证码，最后一步被拒。
// 权威侧是后端那枚开关；控制台这边只有一个构建期开关，两件事别搞混。
//
// 这套守卫钉的是**三件事同时成立**：
//   ① /register 不渲染表单，只渲染「注册暂未开放」提示，并给一条去登录的路；
//   ② /login 仍然渲染表单 —— 注册关的是注册，不是登录（登录仍开放）；
//   ③ 落地页不再有 /register 的可点出口 —— 首屏主 CTA 换成关闭态。
// 少一条，客户就会撞上一次「填完了才被拒」。
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { flush } from '@/test/testkit'
import { useAuth } from '@/stores/auth'
import type * as ConstantsModule from '@/lib/constants'
import type * as AnnouncementsModule from '@/lib/resources/announcements'
import { Register } from './Register'
import { Login } from './Login'
import { Landing } from './Landing'

// 注册关闭 —— 控制台这一侧的开关（构建期烘焙的值在这里被固定为 true）。
vi.mock('@/lib/constants', async (importOriginal) => {
  const actual = await importOriginal<typeof ConstantsModule>()
  return { ...actual, REGISTRATION_CLOSED: true }
})

// 公告接口不进 jsdom — 置空即走静态兜底文案，本套只关心出口与表单。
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
  await act(async () => {})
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
    // 「还没有账户？创建账户」这个出口在注册关闭时是死路，撤掉并说明原因。
    expect(page.text()).not.toContain('创建账户')
    expect(page.text()).toContain('注册暂未开放')
    expect(page.hrefs()).not.toContain('/register')
  })

  it('落地页没有 /register 的可点出口，首屏主 CTA 是关闭态', async () => {
    const page = await mountAt('/', <Landing />)

    expect(page.hrefs(), '落地页仍在承诺注册').not.toContain('/register')
    expect(page.text()).toContain('注册暂时关闭')
  })
})
