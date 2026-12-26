import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ComponentProps, ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { Calculator } from './Calculator'
import { useAuth } from '@/stores/auth'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (k: string) => k,
      i18n: { language: 'zh' },
    }),
  }
})

vi.mock('@/lib/report', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/report')>()
  return { ...actual, reportFunnelStep: vi.fn() }
})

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

function mount(initialEntries: ComponentProps<typeof MemoryRouter>['initialEntries'] = ['/calculator']) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <MemoryRouter initialEntries={initialEntries}>
      <Calculator />
    </MemoryRouter>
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
  return { container, text: () => container.textContent ?? '', unmount }
}

function setSelect(id: string, value: string) {
  const el = document.getElementById(id) as HTMLSelectElement | null
  if (!el) throw new Error(`no select #${id}`)
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value')?.set
  setter?.call(el, value)
  act(() => {
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

function setInput(id: string, value: string) {
  const el = document.getElementById(id) as HTMLInputElement | null
  if (!el) throw new Error(`no input #${id}`)
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
  setter?.call(el, value)
  act(() => {
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

const fillSelfHostCost = (value = '3000') => setInput('calc-machine-cost', value)

beforeEach(() => {
  act(() => {
    useAuth.setState({ user: null, refresh: async () => {} } as never)
  })
})

afterEach(() => {
  while (mounted.length) mounted.pop()!()
})

describe('/calculator 自建侧：读者填了才有数', () => {
  it('默认留空：自建侧是「—」，没有倍数句也没有差额', () => {
    const { text } = mount()
    expect(text()).toContain('4,867')
    expect(text()).toContain('calculator.shTotalLabel')
    expect(text()).toContain('—')
    expect(text()).not.toContain('calculator.ratioNote')
    expect(text()).not.toContain('calculator.differenceLabel')
    expect(text()).toContain('calculator.conclusionScopePending')
  })

  it('填了月成本：自建合计、倍数句与差额一起出现', () => {
    const { text } = mount()
    fillSelfHostCost()
    expect(text()).toContain('13,658')
    expect(text()).toContain('calculator.ratioNote')
    expect(text()).toContain('calculator.differenceLabel')
    expect(text()).toContain('calculator.conclusionScope')
    expect(text()).not.toContain('calculator.conclusionScopePending')
  })
})

describe('/calculator 落地页带入的询价参数', () => {
  it('按落地页选择的规模、上下文、并发与档位预填', () => {
    mount([{
      pathname: '/calculator',
      state: {
        from: 'landing',
        workload: { modelSizeB: 40, contextTokens: 32768, peakConcurrency: 16 },
        tier: 'quarter',
      },
    }])
    expect((document.getElementById('calc-model-size') as HTMLSelectElement).value).toBe('40')
    expect((document.getElementById('calc-context') as HTMLSelectElement).value).toBe('32768')
    expect((document.getElementById('calc-concurrency') as HTMLSelectElement).value).toBe('16')
    expect((document.getElementById('calc-tier') as HTMLSelectElement).value).toBe('quarter')
  })

  it('忽略非法档位并回退默认值', () => {
    mount([{
      pathname: '/calculator',
      state: {
        from: 'landing',
        workload: { modelSizeB: 999, contextTokens: 1, peakConcurrency: 0 },
        tier: 'invalid',
      },
    }])
    expect((document.getElementById('calc-model-size') as HTMLSelectElement).value).toBe('13')
    expect((document.getElementById('calc-context') as HTMLSelectElement).value).toBe('8192')
    expect((document.getElementById('calc-concurrency') as HTMLSelectElement).value).toBe('8')
    expect((document.getElementById('calc-tier') as HTMLSelectElement).value).toBe('month')
  })
})

describe('/calculator 顶栏、主标题与时长档位联动', () => {
  it('主标题是全页唯一 h1，顶栏有登录出口且控件统一直角', () => {
    const { container } = mount()
    const headings = [...container.querySelectorAll('h1')]
    expect(headings).toHaveLength(1)
    expect(headings[0]?.getAttribute('id')).toBe('calc-title')
    expect(headings[0]?.textContent).toContain('calculator.title')

    const header = container.querySelector('header')!
    const hrefs = [...header.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(hrefs).toContain('/login')
    expect(hrefs).toContain('/register')

    const contactBtn = [...header.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'landing.nav.contact')!
    expect(contactBtn).toBeDefined()
    expect(contactBtn.className).toContain('rounded-none')
    expect(contactBtn.className).not.toContain('rounded-full')

    const registerLink = [...header.querySelectorAll('a')].find((a) => a.getAttribute('href') === '/register')!
    expect(registerLink.className).toContain('rounded-none')
    expect(registerLink.className).not.toContain('rounded-full')
  })

  it('右侧四档概览是可点击按钮，与左侧下拉框双向同步当前周期', () => {
    const { container } = mount()
    const tierButtons = () =>
      [...container.querySelectorAll<HTMLButtonElement>('button[data-tier]')].map((button) => ({
        tier: button.getAttribute('data-tier'),
        pressed: button.getAttribute('aria-pressed'),
        button,
      }))
    const byTier = (tier: string) => tierButtons().find((entry) => entry.tier === tier)!

    expect(tierButtons().map((entry) => entry.tier)).toEqual(['day', 'week', 'month', 'quarter'])
    expect(byTier('month').pressed).toBe('true')
    expect(byTier('week').pressed).toBe('false')
    expect(byTier('week').button.className).toContain('hover:')
    expect(byTier('week').button.className).toContain('focus-visible:ring-2')

    act(() => {
      byTier('week').button.click()
    })
    expect((document.getElementById('calc-tier') as HTMLSelectElement).value).toBe('week')
    expect(byTier('week').pressed).toBe('true')
    expect(byTier('month').pressed).toBe('false')

    setSelect('calc-tier', 'quarter')
    expect(byTier('quarter').pressed).toBe('true')
    expect(byTier('week').pressed).toBe('false')
  })
})

describe('/calculator 装不下的负载', () => {
  it('包络内的负载给价，并给倍数句与差额', () => {
    const { text } = mount()
    fillSelfHostCost()
    expect(text()).toContain('4,867')
    expect(text()).toContain('calculator.ratioNote')
    expect(text()).toContain('calculator.differenceLabel')
    expect(text()).not.toContain('calculator.priceUnavailable')
  })

  it('装不下的负载不给数：写「按需报价」，倍数句与差额一起撤下，自建那一侧照旧', () => {
    const { text } = mount()
    fillSelfHostCost()
    setSelect('calc-model-size', '200')
    setSelect('calc-context', '262144')
    setSelect('calc-concurrency', '64')

    expect(text()).toContain('calculator.priceUnavailable')
    expect(text()).toContain('calculator.priceUnavailableNote')
    expect(text()).not.toContain('134,784')
    expect(text()).not.toContain('—')

    expect(text()).not.toContain('calculator.ratioNote')
    expect(text()).not.toContain('calculator.differenceLabel')

    expect(text()).toContain('calculator.shTotalLabel')
    expect(text()).toContain('calculator.breakdownTitle')
    expect(text()).toContain('13,658')
  })
})
