// Dashboard "最新动态" 区块 — 平台公告板在登录态下的三分支：列表渲染
// （kind 徽章 + CTA 白名单）、空列表整区隐藏、错误走本页 errorChip + retry
// 惯例。资源 fetcher 全部在网络缝 stub，断言打向 key 与可见文案。
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { seedOrg, resetOrg, flush } from '@/test/testkit'
import { Dashboard } from './Dashboard'
import type { PublicAnnouncement } from '@/lib/resources/announcements'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (k: string, o?: Record<string, unknown>) =>
        o ? `${k}(${Object.entries(o).map(([n, v]) => `${n}=${String(v)}`).join(',')})` : k,
      i18n: { language: 'zh' },
    }),
  }
})

const state = vi.hoisted(() => ({
  announcements: undefined as PublicAnnouncement[] | undefined,
  announcementsError: false,
}))

vi.mock('@/lib/resources/announcements', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/announcements')>()
  return {
    ...actual,
    fetchPublicAnnouncements: vi.fn(async () => {
      if (state.announcementsError) throw new Error('boom')
      return state.announcements ?? []
    }),
  }
})

// 其余资源全部空态 —— 本测试只关心公告区块，其他卡片的空/加载分支无关紧要。
vi.mock('@/lib/resources/deployments', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/deployments')>()
  return { ...actual, fetchDeployments: vi.fn(async () => ({ deployments: [] })) }
})
vi.mock('@/lib/resources/models', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/models')>()
  return {
    ...actual,
    fetchModels: vi.fn(async () => ({ models: [] })),
    fetchModelVersions: vi.fn(async () => []),
  }
})
vi.mock('@/lib/resources/datasets', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/datasets')>()
  return { ...actual, fetchDatasets: vi.fn(async () => ({ datasets: [] })) }
})
vi.mock('@/lib/resources/training', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/training')>()
  return {
    ...actual,
    fetchTrainingJobs: vi.fn(async () => ({ jobs: [] })),
    fetchTrainingLimits: vi.fn(async () => ({ concurrency: { limit: 1, running: 0 } })),
  }
})
vi.mock('@/lib/resources/evals', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/evals')>()
  return { ...actual, fetchEvalRuns: vi.fn(async () => ({ runs: [] })) }
})
vi.mock('@/lib/resources/billing', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/billing')>()
  const usage = {
    value: 0,
    periodStart: '2026-09-01T00:00:00.000Z',
    periodEnd: '2026-09-30T00:00:00.000Z',
    aggregation: 'sum',
    source: 'rollup',
    rollupLag: null,
  }
  return {
    ...actual,
    fetchInferenceUsage: vi.fn(async () => ({ usage })),
    fetchTrainingUsage: vi.fn(async () => ({ usage })),
  }
})
vi.mock('@/lib/resources/contracts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/contracts')>()
  return {
    ...actual,
    fetchBalance: vi.fn(async () => null),
    fetchBalanceEntries: vi.fn(async () => ({ entries: [] })),
  }
})

function entry(overrides: Partial<PublicAnnouncement> = {}): PublicAnnouncement {
  return {
    id: 'ann_gpu_sale',
    kind: 'activity',
    pinned: true,
    titleZh: 'GPU 限时折扣',
    bodyZh: 'A100 五折',
    titleEn: 'GPU flash sale',
    bodyEn: 'A100 half price',
    actionUrl: '/billing?topup=100',
    startsAt: null,
    endsAt: null,
    createdAt: new Date(Date.now() - 3600_000).toISOString(),
    updatedAt: new Date(Date.now() - 3600_000).toISOString(),
    ...overrides,
  } as PublicAnnouncement
}

const mounted: Array<() => void> = []

function mount() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: () => 0 } } })}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Dashboard />
      </MemoryRouter>
    </QueryClientProvider>
  )
  act(() => {
    root.render(tree)
  })
  const unmount = () =>
    act(() => {
      root.unmount()
      container.remove()
    })
  mounted.push(unmount)
  return { container, text: () => container.textContent ?? '' }
}

async function settle() {
  await flush()
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
}

beforeEach(() => {
  state.announcements = undefined
  state.announcementsError = false
  resetOrg()
  seedOrg()
})

afterEach(() => {
  while (mounted.length) mounted.pop()!()
})

describe('Dashboard 最新动态区块', () => {
  it('renders live announcements with kind badge, title and whitelisted CTA', async () => {
    state.announcements = [
      entry(),
      entry({ id: 'ann_maint', kind: 'announcement', pinned: false, titleEn: 'Maintenance window', actionUrl: null }),
      // 外链动作一律降级为纯文本 —— CTA 白名单只放 console 相对路径。
      entry({ id: 'ann_evil', kind: 'announcement', pinned: false, titleEn: 'External-link notice', actionUrl: 'https://evil.example/x' }),
    ]

    const { container, text } = mount()
    await settle()

    const region = container.querySelector('section[role="region"]')
    expect(region).not.toBeNull()
    const shown = text()
    expect(shown).toContain('dashboard.updates.title')
    expect(shown).toContain('count=3')
    expect(shown).toContain('announcements.kind.activity')
    expect(shown).toContain('announcements.kind.announcement')
    // locale store 默认 en → titleEn 优先渲染（zh 回退由资源层测试覆盖）。
    expect(shown).toContain('GPU flash sale')
    expect(shown).toContain('Maintenance window')

    // 只有合法内部路径的公告渲染 CTA 链接。
    const links = [...region!.querySelectorAll('a')]
    expect(links).toHaveLength(1)
    expect(links[0]!.getAttribute('href')).toBe('/billing?topup=100')
    expect(shown).toContain('External-link notice')
  })

  it('hides the whole section when the board is empty', async () => {
    state.announcements = []

    const { container, text } = mount()
    await settle()

    expect(container.querySelector('section[role="region"]')).toBeNull()
    expect(text()).not.toContain('dashboard.updates.title')
    // 其余区块照常渲染 —— 公告缺席不影响工作流卡。
    expect(text()).toContain('dashboard.title')
  })

  it('shows a retryable error chip when the fetch fails', async () => {
    state.announcementsError = true

    const { container, text } = mount()
    // 页面 query 带 retry:1 —— retryDelay:()=>0 让重试立即发生，但仍需
    // 几轮宏任务让 fail → schedule → fail → isError 链落定。
    await settle()
    await settle()

    expect(container.querySelector('section[role="region"]')).toBeNull()
    expect(text()).toContain('common.retry')
  })
})
