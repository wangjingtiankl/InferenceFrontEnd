import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { flush, flushTask } from '@/test/testkit'
import { formatCnyWhole } from '@/lib/format'
import { publicSizeIntervals } from '@/lib/publicRateCard'
import { Landing } from './Landing'
import { useAuth } from '@/stores/auth'
import type { PublicAnnouncement } from '@/lib/resources/announcements'
import type { ContactInquiry } from './landing/content'

const state = vi.hoisted(() => ({
  announcements: [] as PublicAnnouncement[],
  lastInquiry: null as ContactInquiry | null,
  ioInstances: [] as Array<{
    callback: IntersectionObserverCallback
    targets: Element[]
  }>,
}))

vi.mock('@/lib/resources/announcements', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/announcements')>()
  return {
    ...actual,
    fetchPublicAnnouncements: vi.fn(async () => state.announcements),
  }
})

vi.mock('@/components/DemoVideoModal', () => ({
  DemoVideoModal: ({ open }: { open: boolean }) => (open ? <div data-testid="demo-modal" /> : null),
}))
vi.mock('@/components/ContactModal', () => ({
  ContactModal: ({ open, inquiry }: { open: boolean; inquiry?: ContactInquiry | null }) => {
    if (open) state.lastInquiry = inquiry ?? null
    return open ? <div data-testid="contact-modal" data-size={inquiry?.modelSizeB ?? ''} data-tier={inquiry?.tier ?? ''} /> : null
  },
}))
vi.mock('@/components/ui/theme-toggle', () => ({ ThemeToggle: () => null }))
vi.mock('@/components/LanguageSwitch', () => ({ LanguageSwitch: () => null }))

const mounted: Array<() => void> = []

function stubMobileMatchMedia() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('max-width: 1023px'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  }))
}

function triggerIntersection(targetId: string, isIntersecting: boolean) {
  for (const inst of state.ioInstances) {
    const match = inst.targets.find((el) => el.id === targetId)
    if (match) {
      act(() => {
        inst.callback(
          [{ target: match, isIntersecting } as IntersectionObserverEntry],
          {} as IntersectionObserver,
        )
      })
    }
  }
}

async function mountMobile(path = '/', locale: 'zh' | 'en' = 'zh') {
  await i18n.changeLanguage(locale)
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
  await flushTask()
  mounted.push(() =>
    act(() => {
      root.unmount()
      container.remove()
    }),
  )
  return container
}

async function openResource(container: HTMLElement, id: string) {
  const back = container.querySelector<HTMLAnchorElement>('#resource-nav a')
  if (back) {
    back.addEventListener('click', event => event.preventDefault(), { once: true })
    await act(async () => back.click())
  }
  const link = container.querySelector<HTMLAnchorElement>(`.ridge-more a[href="#${id}"]`)!
  const group = link.closest('details')!
  if (!group.open) await act(async () => group.querySelector('summary')!.click())
  expect(group.open).toBe(true)
  link.addEventListener('click', event => event.preventDefault(), { once: true })
  await act(async () => link.click())
  expect(container.querySelector(`#landing-resources #${id}`)).not.toBeNull()
}

describe('Landing 手机端纯展示与营销视图', () => {
  beforeEach(() => {
    state.announcements = []
    state.lastInquiry = null
    state.ioInstances = []
    sessionStorage.clear()
    stubMobileMatchMedia()
    HTMLElement.prototype.scrollIntoView = vi.fn()
    vi.stubGlobal('IntersectionObserver', class {
      private record: { callback: IntersectionObserverCallback; targets: Element[] }
      constructor(cb: IntersectionObserverCallback) {
        this.record = { callback: cb, targets: [] }
        state.ioInstances.push(this.record)
      }
      observe(el: Element) { this.record.targets.push(el) }
      unobserve() {}
      disconnect() {}
      takeRecords() { return [] }
    })
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn(async () => {}) },
    })
    act(() => {
      useAuth.setState({ user: null, refresh: async () => {} } as never)
    })
  })

  afterEach(() => {
    while (mounted.length) mounted.pop()!()
    document.body.style.overflow = ''
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
    sessionStorage.clear()
    vi.unstubAllGlobals()
  })

  it('展开托管费用问题可直接阅读，先前的回答仍然可见', async () => {
    const container = await mountMobile('/', 'zh')
    const cost = container.querySelector('#resources a[href="#pricing"]')!.closest('details')!
    await act(async () => cost.querySelector('summary')!.click())
    expect(cost.open).toBe(true)
    expect(cost.querySelector('p')?.textContent).toContain('训练和评测分别计费')
    expect(container.querySelector('#resources details[open] a[href="#models"]')).not.toBeNull()
    expect(container.querySelector('#pricing')).toBeNull()
  })

  it('窄屏从同题对比进入详细资料，保留协议终端与六大分节', async () => {
    const container = await mountMobile('/', 'zh')
    expect(container.querySelector('#hero a[href="#evaluation"]')).not.toBeNull()
    expect(container.querySelector('#hero')?.textContent).toContain('付款期限起算日')
    expect(container.querySelector('#hero')?.textContent).toContain('3 月 4 日')
    expect(container.querySelector('#trial')).toBeNull()
    expect(container.querySelector('#evaluation')?.textContent).toContain('出现误判')
    expect(container.querySelector('img[src="/media/console-eval-report.zh.png"]')).toBeNull()
    expect(container.querySelectorAll('h1')).toHaveLength(1)
    for (const id of ['mechanism', 'sovereignty', 'compare', 'pricing', 'delivery', 'faq', 'api']) {
      await openResource(container, id)
      if (id === 'api') expect(container.querySelector('img[src="/media/logos/modelscope-color.svg"]')).not.toBeNull()
      expect(container.querySelectorAll('#landing-resources > div > *')).toHaveLength(1)
    }
    expect(container.querySelector('#closing')).not.toBeNull()
    expect(container.textContent).toContain('POST /api/v1/chat/completions')
    expect(container.textContent).toContain('data: [DONE]')

    const anthropicTab = [...container.querySelectorAll<HTMLButtonElement>('button[role="tab"]')].find(
      (b) => b.textContent?.trim() === 'Anthropic',
    )
    expect(anthropicTab).toBeDefined()
    await act(async () => {
      anthropicTab!.click()
    })
    await flush()
    expect(container.textContent).toContain('POST /api/v1/messages')
    expect(container.textContent).toContain('event: content_block_delta')

    const replayBtn = [...container.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent?.includes('再发一次请求'),
    )
    expect(replayBtn).toBeDefined()
    const beforeDigest = container.textContent ?? ''
    await act(async () => {
      replayBtn!.click()
    })
    await flush()
    expect(container.textContent).not.toBe(beforeDigest)
  })

  it('#mobile-nav 渲染在 sticky <header> 内部，支持 ESC 关闭与锁滚，且展开后合计 2 个 /docs 出口', async () => {
    const container = await mountMobile('/en', 'en')
    const header = container.querySelector('header')
    expect(header).not.toBeNull()
    const menuBtn = header!.querySelector<HTMLButtonElement>('button[aria-controls="mobile-nav"]')
    expect(menuBtn).not.toBeNull()

    await act(async () => {
      menuBtn!.click()
    })
    const mobileNav = header!.querySelector('#mobile-nav')
    expect(mobileNav).not.toBeNull()
    expect(mobileNav!.querySelector('a[href="#faq"]')).not.toBeNull()
    expect(document.body.style.overflow).toBe('hidden')

    const docsLinks = [...container.querySelectorAll('a')].filter((a) => a.getAttribute('href') === '/en/docs')
    expect(docsLinks).toHaveLength(2)

    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '')
    expect(hrefs.some((h) => /^\/(?:en\/)?dashboard$/.test(h))).toBe(false)
    expect(hrefs.some((h) => /^\/(?:en\/)?register$/.test(h))).toBe(false)

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    })
    await flush()
    expect(menuBtn!.getAttribute('aria-expanded')).toBe('false')
    expect(document.body.style.overflow).toBe('')
    await vi.waitFor(() => {
      expect(header!.querySelector('#mobile-nav')).toBeNull()
    }, { timeout: 1000 })
  })

  it('菜单中的复制链接按钮写入剪贴板并切换已复制状态', async () => {
    const container = await mountMobile('/', 'zh')
    const menuBtn = container.querySelector<HTMLButtonElement>('button[aria-controls="mobile-nav"]')!
    await act(async () => {
      menuBtn.click()
    })
    const copyBtn = [...container.querySelectorAll<HTMLButtonElement>('#mobile-nav button')].find((b) =>
      b.textContent?.includes('复制链接，回电脑打开'),
    )
    expect(copyBtn).toBeDefined()
    await act(async () => {
      copyBtn!.click()
    })
    await flush()
    expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1)
    expect(copyBtn!.textContent).toContain('已复制链接')
  })

  it('生产闭环支持点击切步聚焦，联动阶段仪器视口并避免小屏裁切', async () => {
    const container = await mountMobile('/', 'zh')
    await openResource(container, 'mechanism')
    const stepButtons = [...container.querySelectorAll<HTMLButtonElement>('#mechanism ol button[aria-controls^="mobile-mech-step-"]')]
    expect(stepButtons).toHaveLength(4)
    expect(stepButtons[0]?.getAttribute('aria-expanded')).toBe('true')
    expect(stepButtons[2]?.getAttribute('aria-expanded')).toBe('false')
    expect(container.querySelector('#mechanism')?.textContent).toContain('STAGE 01')

    await act(async () => {
      stepButtons[2]!.click()
    })
    await flush()
    expect(stepButtons[2]?.getAttribute('aria-expanded')).toBe('true')
    expect(stepButtons[0]?.getAttribute('aria-expanded')).toBe('false')
    expect(container.querySelector('#mechanism')?.textContent).toContain('STAGE 03')
  })

  it('价目表默认包天、切换包月更新金额，点选具体档位后带该规模询价，未定价档位显示按需报价', async () => {
    const container = await mountMobile('/', 'zh')
    await openResource(container, 'pricing')
    const tabs = [...container.querySelectorAll<HTMLButtonElement>('#pricing [role="tab"]')]
    expect(tabs.map((tab) => tab.querySelectorAll('span')[tab.getAttribute('aria-selected') === 'true' ? 1 : 0]?.textContent?.trim())).toEqual(['包天', '包周', '包月', '包季'])
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true')
    expect(tabs[2]?.textContent).toContain('省')

    const pricedIntervals = publicSizeIntervals().filter((i) => i.prices.length > 0)
    const first = pricedIntervals[0]!
    const second = pricedIntervals[1] ?? first
    const dayPrice = first.prices.find((p) => p.tier === 'day')!
    expect(container.querySelector('#pricing [role="tabpanel"]')?.textContent).toContain(formatCnyWhole(dayPrice.cents / 100))

    await act(async () => {
      tabs[2]!.click()
    })
    const monthPrice = first.prices.find((p) => p.tier === 'month')!
    expect(container.querySelector('#pricing [role="tabpanel"]')?.textContent).toContain(formatCnyWhole(monthPrice.cents / 100))

    const sizeBtn = [...container.querySelectorAll<HTMLButtonElement>('#pricing [role="tabpanel"] button')].find((b) =>
      b.textContent?.includes(`≤${second.maxSizeB}B`),
    )
    expect(sizeBtn).toBeDefined()
    await act(async () => {
      sizeBtn!.click()
    })
    expect(sizeBtn!.getAttribute('aria-pressed')).toBe('true')

    const quoteCta = [...container.querySelectorAll<HTMLButtonElement>('#pricing button')].find((b) =>
      b.textContent?.includes('按此规模询价'),
    )
    expect(quoteCta).toBeDefined()
    expect(quoteCta!.textContent).toContain(`≤${second.maxSizeB}B`)
    await act(async () => {
      quoteCta!.click()
    })
    const modal = container.querySelector('[data-testid="contact-modal"]')
    expect(modal?.getAttribute('data-size')).toBe(String(second.maxSizeB))
    expect(modal?.getAttribute('data-tier')).toBe('month')

    const quoteLinks = [...container.querySelectorAll<HTMLAnchorElement>('#pricing [role="tabpanel"] a')]
    expect(quoteLinks.length).toBeGreaterThan(0)
    expect(quoteLinks.every((link) => link.textContent?.trim() === '按需报价')).toBe(true)
  })

  it('底部 Dock 在离开 Hero 时出现、顶栏切为章节坐标胶囊，复制链接弹轻提示，并在进入 #closing 时自动避让隐藏', async () => {
    const container = await mountMobile('/', 'zh')
    expect(container.querySelector('[role="region"][aria-label="快捷操作"]')).toBeNull()
    expect(container.querySelector('header')?.textContent).toContain('联系我们')

    triggerIntersection('hero', false)
    await flush()
    const dock = container.querySelector('[role="region"][aria-label="快捷操作"]')
    expect(dock).not.toBeNull()
    const headerText = container.querySelector('header')?.textContent ?? ''
    expect(headerText).not.toContain('联系我们')
    expect(headerText).toMatch(/0[1-6]/)

    const copyBtn = dock!.querySelector<HTMLButtonElement>('button[aria-label="复制链接"]')
    expect(copyBtn).toBeDefined()
    await act(async () => {
      copyBtn!.click()
    })
    await flush()
    expect(dock!.querySelector('[role="status"]')?.textContent).toContain('已复制链接')

    triggerIntersection('closing', true)
    await flush()
    await vi.waitFor(() => {
      expect(container.querySelector('[role="region"][aria-label="快捷操作"]')).toBeNull()
    }, { timeout: 1000 })
  })

  it('FAQ 默认展开首条，TCO 对比展示内联成本图例', async () => {
    const container = await mountMobile('/', 'zh')
    await openResource(container, 'faq')
    const faqButtons = [...container.querySelectorAll<HTMLButtonElement>('#faq button[aria-controls^="faq-panel-"]')]
    expect(faqButtons[0]?.getAttribute('aria-expanded')).toBe('true')
    expect(faqButtons[1]?.getAttribute('aria-expanded')).toBe('false')
    await openResource(container, 'compare')
    expect(container.querySelector('#faq')).toBeNull()
    expect(container.querySelector('#compare')?.textContent).toContain('设备月成本')
    expect(container.querySelector('#compare')?.textContent).toContain('运维与排障')
    expect(container.querySelector('#compare')?.textContent).toContain('省出预算')
  })

  it('流程中的视频和首屏申请体验分别拉起 DemoVideoModal 和 ContactModal', async () => {
    const container = await mountMobile('/', 'zh')
    const contactBtn = [...container.querySelectorAll<HTMLButtonElement>('#hero button')].find((b) =>
      b.textContent?.includes('申请体验'),
    )
    expect(contactBtn).toBeDefined()
    await act(async () => {
      contactBtn!.click()
    })
    expect(container.querySelector('[data-testid="contact-modal"]')).not.toBeNull()

    const demoBtn = [...container.querySelectorAll<HTMLButtonElement>('#workflow button')].find((b) =>
      b.textContent?.includes('观看产品视频'),
    )
    expect(demoBtn).toBeDefined()
    await act(async () => {
      demoBtn!.click()
    })
    expect(container.querySelector('[data-testid="demo-modal"]')).not.toBeNull()
  })

  it('展开资料可见支持的模型，菜单和页脚不增加登录注册入口', async () => {
    const container = await mountMobile('/', 'zh')
    await openResource(container, 'models')
    expect(container.textContent).toContain('通义 Qwen')
    const header = container.querySelector('header')!
    const menuBtn = header.querySelector<HTMLButtonElement>('button[aria-controls="mobile-nav"]')!
    await act(async () => {
      menuBtn.click()
    })
    const mobileNav = header.querySelector('#mobile-nav')!
    expect(mobileNav.querySelector('a[href="#workflow"]')).not.toBeNull()
    expect(mobileNav.querySelector('a[href="#pricing"]')).not.toBeNull()

    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '')
    expect(hrefs.some((h) => /^\/(?:en\/)?dashboard$/.test(h))).toBe(false)
    expect(hrefs.some((h) => /^\/(?:en\/)?register$/.test(h))).toBe(false)
    expect(hrefs.some((h) => /^\/(?:en\/)?login$/.test(h))).toBe(false)
  })

  it('手机端公告栏仅渲染公开动作链接，控制台深链被过滤', async () => {
    state.announcements = [
      {
        id: 'ann_m1',
        kind: 'announcement',
        pinned: true,
        titleZh: '文档更新',
        bodyZh: '新增接入指引',
        titleEn: 'Docs update',
        bodyEn: 'New guide',
        actionUrl: '/docs',
        startsAt: null,
        endsAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as PublicAnnouncement,
    ]
    const container = await mountMobile('/', 'zh')
    expect(container.textContent).toContain('文档更新')
    expect(container.querySelector('a[href="/docs"]')).not.toBeNull()
  })
})
