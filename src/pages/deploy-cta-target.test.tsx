// 已登录读者的部署 CTA 必须落到真路由（断链事故：落地页价格卡与 /calculator 都指向
// `/deployments/new`，而它不是一条路由 —— 被手写的明细路由 `deployments/:id` 接住，
// fetchDeployment(orgId, "new") → 404。编译、lint、单测全绿，只有真人点得到）。
//
// 这里把两个调用点收成一处断言：落点是 ROUTE_MANIFEST 里的列表路由 + 已注册的深链参数，
// 且 matchRoutes 解析不出任何路径参数（解析出来就说明掉进了 `/:id` 明细路由）。
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, matchRoutes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/components/ui/toast'
import { flush, seedOrg, resetOrg } from '@/test/testkit'
import { ROUTE_MANIFEST } from '@/lib/nav'
import { useAuth } from '@/stores/auth'
import { Landing } from './Landing'
import { Calculator } from './Calculator'
import { Deployments } from './Deployments'

vi.mock('@/lib/resources/announcements', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/announcements')>()
  return { ...actual, fetchPublicAnnouncements: vi.fn(async () => []) }
})

// 视觉层与网络层不进 jsdom 断言面（与 landing 其余两套测试同款 stub）。
vi.mock('@/components/StreamAmbience', () => ({ StreamAmbience: () => null }))
vi.mock('@/components/DemoVideoModal', () => ({ DemoVideoModal: () => null }))
vi.mock('@/components/ContactModal', () => ({ ContactModal: () => null }))
vi.mock('@/components/ui/theme-toggle', () => ({ ThemeToggle: () => null }))
vi.mock('@/components/LanguageSwitch', () => ({ LanguageSwitch: () => null }))
vi.mock('@/lib/report', () => ({ reportFunnelStep: vi.fn(), reportError: vi.fn(), installGlobalErrorReporters: vi.fn() }))

if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia
}

/** 控制台索引路由表 —— App.tsx 由同一份 ROUTE_MANIFEST 派生。
 *  明细路由（deployments/:id 等）刻意不在表内：命中它才会被误接成详情页。 */
const CONSOLE_ROUTES = ROUTE_MANIFEST.map((e) => ({ path: e.to }))

/** 已判死的落点：列表路由 + 深链参数（Deployments.tsx 读它展开向导）。 */
const DEPLOY_TARGET = '/deployments?selectGpu=1'

const mounted: Array<() => void> = []

async function mount(node: ReactElement, path: string) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
  act(() => { root.render(tree) })
  await flush()
  await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
  mounted.push(() => act(() => { root.unmount(); container.remove() }))
  return container
}

/** 部署 CTA 的落点集合：落地页上有三处（首屏、块 04 价格卡、块 05 自助支），
 *  它们是同一个动词的三次出现，共用 `usePrimaryCta` 一根分叉 ——
 *  所以这里断言的是「全部落点彼此相同且是真路由」，不是「只有一个」。
 *  2026-10-18 前落地页只有价格卡一处，故当时断的是「恰好一个」；改断言后
 *  「某处落点被改成分叉」仍会红（集合里有第二个不同值）。 */
function deployCtaHrefs(container: HTMLElement, where: string): string[] {
  const hrefs = [...container.querySelectorAll('a')]
    .map((a) => a.getAttribute('href'))
    .filter((h): h is string => !!h && h.startsWith('/deployments'))
  expect(hrefs.length, `${where} 上一个 /deployments 落点都没有`).toBeGreaterThan(0)
  expect(new Set(hrefs).size, `${where} 上出现了分叉的部署落点：${hrefs.join(' / ')}`).toBe(1)
  return hrefs
}

/** 落点判定：必须解析成某条控制台索引路由，且解析不出路径参数。
 *  带参数即说明它掉进了 `deployments/:id` 这类明细路由（事故当天就是这条）。 */
function resolvesToConsoleIndex(href: string) {
  const { pathname, searchParams } = new URL(href, 'http://x')
  const matched = matchRoutes(CONSOLE_ROUTES, pathname)
  return {
    ok: matched != null && Object.keys(matched.at(-1)?.params ?? {}).length === 0,
    params: matched?.at(-1)?.params ?? null,
    selectGpu: searchParams.get('selectGpu'),
  }
}

describe('已登录读者的部署 CTA 落点', () => {
  beforeEach(() => {
    act(() => { useAuth.setState({ user: { id: 'u1', email: 'a@b.c' }, refresh: async () => {} } as never) })
  })
  afterEach(() => {
    while (mounted.length) mounted.pop()!()
    resetOrg()
    act(() => { useAuth.setState({ user: null, refresh: async () => {} } as never) })
  })

  it('判定谓词能把事故当天的死链判出来（谓词本身可判，不是恒真）', () => {
    expect(resolvesToConsoleIndex('/deployments/new').ok).toBe(false)
    expect(resolvesToConsoleIndex('/deployments').ok).toBe(true)
  })

  it('落地页与 /calculator 同落点，且解析成列表路由而非 deployments/:id', async () => {
    const landing = await mount(<Landing />, '/')
    const calc = await mount(<Calculator />, '/calculator')

    // 两处必须同改 —— 漏一处不报错，只让算账页继续落 404。
    for (const href of [...deployCtaHrefs(landing, '落地页'), ...deployCtaHrefs(calc, '/calculator')]) {
      const { ok, params, selectGpu } = resolvesToConsoleIndex(href)
      expect(ok, `${href} 不解析成控制台索引路由（解析出 params=${Object.keys(params ?? {}).join(',')}）`).toBe(true)
      expect(selectGpu).toBe('1')
      expect(href).toBe(DEPLOY_TARGET)
    }
  })

  it('深链参数真的展开向导 —— 少了它 CTA 落在一个空列表上（不发请求、不报错）', async () => {
    seedOrg()
    const container = await mount(<Deployments />, DEPLOY_TARGET)
    // 列表区标题 + 向导首步（deploy-step-1）同时在：深链参数让向导默认展开。
    expect(container.querySelector('#deploy-step-1')).not.toBeNull()
  })
})
