// /docs 公开文档页 — 端点参考运行时 fetch /openapi.json（同源静态资产）。
// 测试 mock 全局 fetch 返回一个 2-path 的迷你规范；t() 回显 key（与
// landing-announcement.test.tsx 同一 harness 惯例）。
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { flush, makeQueryClient } from '@/test/testkit'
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

// 头部装置件不进 jsdom 断言面 —— 与 landing 测试同款 stub。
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
    '/api/catalog': {
      get: {
        tags: ['Catalog'],
        summary: 'Shared model catalog',
        responses: {
          '200': {
            description: 'catalog',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    items: { type: 'array', items: { $ref: '#/components/schemas/PublicCatalogEntry' } },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      PublicCatalogEntry: { type: 'object', properties: { modelKey: { type: 'string' } } },
    },
  },
}

const state = vi.hoisted(() => ({ specOk: true }))

const mounted: Array<() => void> = []

function mount() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter initialEntries={['/docs']}>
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

beforeEach(() => {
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

    //  quickstart 章节与动作
    expect(text()).toContain('docs.quickstart.title')
    expect(text()).toContain('docs.actions.createKey')
    expect(fetch).toHaveBeenCalledWith('/openapi.json', expect.anything())

    // 端点参考：方法徽章 + 路径 + summary + 参数表 + 响应
    expect(text()).toContain('POST')
    expect(text()).toContain('/api/v1/chat/completions')
    expect(text()).toContain('Chat completions (SSE when stream:true)')
    expect(text()).toContain('GET')
    expect(text()).toContain('/api/catalog')
    expect(text()).toContain('503')

    // 建密钥动作指向控制台 /api-keys
    const links = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(links).toContain('/api-keys')
    expect(links).toContain('/openapi.yaml')
    expect(links).toContain('/openapi.json')
  })

  it('tolerates a missing spec — shows the load-failed note + raw download', async () => {
    state.specOk = false
    const { text } = mount()
    await settle()

    expect(text()).toContain('docs.reference.loadFailed')
    // 端点参考不渲染（代码片段字面量里的路径不算 —— 断言只在规范数据里出现的文案）
    expect(text()).not.toContain('Chat completions (SSE when stream:true)')
    expect(text()).not.toContain('/api/catalog')
  })
})
