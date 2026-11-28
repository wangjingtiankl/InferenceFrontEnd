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

const CONSOLE_ROUTES = ROUTE_MANIFEST.map((e) => ({ path: e.to }))

const DEPLOY_TARGET = '/deployments?new=1'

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

function deployCtaHrefs(container: HTMLElement, where: string): string[] {
  const hrefs = [...container.querySelectorAll('a')]
    .map((a) => a.getAttribute('href'))
    .filter((h): h is string => !!h && h.startsWith('/deployments'))
  expect(hrefs.length, `${where} 上一个 /deployments 落点都没有`).toBeGreaterThan(0)
  expect(new Set(hrefs).size, `${where} 上出现了分叉的部署落点：${hrefs.join(' / ')}`).toBe(1)
  return hrefs
}

function resolvesToConsoleIndex(href: string) {
  const { pathname, searchParams } = new URL(href, 'http://x')
  const matched = matchRoutes(CONSOLE_ROUTES, pathname)
  return {
    ok: matched != null && Object.keys(matched.at(-1)?.params ?? {}).length === 0,
    params: matched?.at(-1)?.params ?? null,
    new: searchParams.get('new'),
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

    for (const href of [...deployCtaHrefs(landing, '落地页'), ...deployCtaHrefs(calc, '/calculator')]) {
      const { ok, params, new: verb } = resolvesToConsoleIndex(href)
      expect(ok, `${href} 不解析成控制台索引路由（解析出 params=${Object.keys(params ?? {}).join(',')}）`).toBe(true)
      expect(verb).toBe('1')
      expect(href).toBe(DEPLOY_TARGET)
    }
  })

  it('深链参数真的展开向导 —— 少了它 CTA 落在一个空列表上（不发请求、不报错）', async () => {
    seedOrg()
    const container = await mount(<Deployments />, DEPLOY_TARGET)
    expect(container.querySelector('#deploy-step-1')).not.toBeNull()
  })
})
