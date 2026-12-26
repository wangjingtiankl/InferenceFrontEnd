import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { flush, makeQueryClient } from '@/test/testkit'
import { useAuth } from '@/stores/auth'
import { Docs } from './Docs'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (k: string, o?: Record<string, unknown>) =>
        o ? `${k}(${Object.entries(o).map(([n, v]) => `${n}=${String(v)}`).join(',')})` : k,
      i18n: { language: 'en' },
    }),
  }
})

vi.mock('@/components/ui/theme-toggle', () => ({ ThemeToggle: () => null }))
vi.mock('@/components/LanguageSwitch', () => ({ LanguageSwitch: () => null }))

const SPEC = {
  openapi: '3.1.0',
  info: { title: 'Togence Public API', version: '0.1.0' },
  paths: {
    '/api/v1/chat/completions': {
      post: {
        tags: ['Gateway'],
        summary: 'Chat completions (SSE when stream:true)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['model', 'messages'],
                properties: {
                  model: { type: 'string', description: 'Deployment name' },
                  messages: { type: 'array', items: { type: 'object' } },
                  stream: { type: 'boolean', default: false },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'JSON or text/event-stream' },
          '503': { description: 'cold start', headers: { 'Retry-After': { schema: { type: 'integer' } } } },
        },
      },
    },
    '/ready': {
      get: {
        tags: ['System'],
        summary: 'Readiness probe',
        responses: {
          '200': { description: 'ready' },
          '503': {
            description: 'not ready',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Error: { type: 'object', properties: { code: { type: 'string' } } },
    },
  },
}

const state = vi.hoisted(() => ({ specOk: true }))

const mounted: Array<() => void> = []

function mount(path = '/docs') {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Docs />
      </MemoryRouter>
    </QueryClientProvider>
  )
  act(() => {
    root.render(tree)
  })
  mounted.push(() =>
    act(() => {
      root.unmount()
      container.remove()
    }),
  )
  return { container, text: () => container.textContent ?? '' }
}

async function settle() {
  await flush()
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
}

function setFilter(container: HTMLElement, value: string) {
  const input = container.querySelector<HTMLInputElement>('#docs-endpoint-filter')
  if (!input) throw new Error('no endpoint filter input')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  act(() => {
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

beforeEach(() => {
  act(() => {
    useAuth.setState({ user: null, refresh: async () => {} } as never)
  })
  state.specOk = true
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      state.specOk
        ? { ok: true, status: 200, json: async () => SPEC }
        : { ok: false, status: 404, json: async () => ({}) },
    ),
  )
})

afterEach(() => {
  while (mounted.length) mounted.pop()!()
  vi.unstubAllGlobals()
})

describe('Docs 公开文档页', () => {
  it('renders quickstart + endpoint reference from /openapi.json', async () => {
    const { container, text } = mount()
    await settle()

    expect(text()).toContain('docs.quickstart.title')
    expect(text()).toContain('docs.actions.createKey')
    expect(fetch).toHaveBeenCalledWith('/openapi.json', expect.anything())

    expect(text()).toContain('POST')
    expect(text()).toContain('/api/v1/chat/completions')
    expect(text()).toContain('Chat completions (SSE when stream:true)')
    expect(text()).toContain('GET')
    expect(text()).toContain('/ready')
    expect(text()).toContain('Readiness probe')
    expect(text()).toContain('503')

    const links = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(links).toContain('/api-keys')
    expect(links).toContain('/openapi.yaml')
    expect(links).toContain('/openapi.json')
  })

  it('顶栏有返回首页与登录出口，en 路径下保留 /en 前缀，已登录时切为控制台', async () => {
    const anon = mount('/en/docs')
    await settle()
    const anonHrefs = [...anon.container.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(anon.text()).toContain('docs.nav.home')
    expect(anon.text()).toContain('docs.nav.login')
    expect(anonHrefs).toContain('/en/login')
    expect(anonHrefs).toContain('/en')

    act(() => {
      useAuth.setState({ user: { id: 'u1' }, refresh: async () => {} } as never)
    })
    const logged = mount('/docs')
    await settle()
    const loggedHrefs = [...logged.container.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(logged.text()).toContain('docs.nav.console')
    expect(loggedHrefs).toContain('/dashboard')
    expect(loggedHrefs).not.toContain('/login')
  })

  it('代码示例是单份语言切换 tabs：cURL 只出现一次，Python / Node 切换后替换面板', async () => {
    const { container, text } = mount()
    await settle()

    const curlSnippet = 'curl https://togence.com/api/v1/chat/completions'
    expect(text().split(curlSnippet).length - 1).toBe(1)
    expect(text()).not.toContain('from openai import OpenAI')
    expect(text()).not.toContain('const res = await fetch')

    const tabs = [...container.querySelectorAll<HTMLButtonElement>('button[role="tab"]')]
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual([
      'docs.examples.curl',
      'docs.examples.python',
      'docs.examples.node',
    ])
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true')

    await act(async () => {
      tabs[1]!.click()
    })
    expect(text()).toContain('from openai import OpenAI')
    expect(text()).not.toContain(curlSnippet)
    expect(container.querySelectorAll('button[role="tab"][aria-selected="true"]')).toHaveLength(1)
    expect(container.querySelector('button[role="tab"][aria-selected="true"]')?.textContent?.trim()).toBe(
      'docs.examples.python',
    )

    const nodeTab = [...container.querySelectorAll<HTMLButtonElement>('button[role="tab"]')].find(
      (b) => b.textContent?.trim() === 'docs.examples.node',
    )!
    await act(async () => {
      nodeTab.click()
    })
    expect(text()).toContain('const res = await fetch')
    expect(text()).not.toContain('from openai import OpenAI')
  })

  it('桌面端有吸顶目录锚点，端点关键词筛选即时收窄列表且无结果时给出提示', async () => {
    const { container, text } = mount()
    await settle()

    const toc = container.querySelector('aside nav')
    expect(toc).not.toBeNull()
    expect(toc!.className).toContain('sticky')
    const tocHrefs = [...toc!.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(tocHrefs).toEqual(['#docs-quickstart', '#docs-examples', '#docs-concepts', '#docs-reference'])

    setFilter(container, 'ready')
    expect(text()).toContain('Readiness probe')
    expect(text()).not.toContain('Chat completions (SSE when stream:true)')

    setFilter(container, 'chat')
    expect(text()).toContain('Chat completions (SSE when stream:true)')
    expect(text()).not.toContain('Readiness probe')

    setFilter(container, 'no-such-endpoint-xyz')
    expect(text()).toContain('docs.reference.filterEmpty')
    expect(text()).not.toContain('Readiness probe')
    expect(text()).not.toContain('Chat completions (SSE when stream:true)')
  })

  it('按钮与代码卡片统一为直角语法（rounded-none），不再混用大圆角', async () => {
    const { container } = mount()
    await settle()

    const createKey = [...container.querySelectorAll('a')].find((a) => a.textContent?.trim() === 'docs.actions.createKey')!
    expect(createKey.className).toContain('rounded-none')
    expect(createKey.className).not.toContain('rounded-full')

    const copyBtn = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes('common.copy'))
    expect(copyBtn).not.toBeNull()
    expect(copyBtn!.className).toContain('rounded-none')
    expect(copyBtn!.className).not.toContain('rounded-pill')

    const codeCard = [...container.querySelectorAll('div')].find((d) => d.className.includes('overflow-hidden'))
    expect(codeCard?.className).toContain('rounded-none')
  })

  it('tolerates a missing spec — shows the load-failed note + raw download', async () => {
    state.specOk = false
    const { text } = mount()
    await settle()

    expect(text()).toContain('docs.reference.loadFailed')
    expect(text()).not.toContain('Chat completions (SSE when stream:true)')
    expect(text()).not.toContain('/ready')
  })
})
