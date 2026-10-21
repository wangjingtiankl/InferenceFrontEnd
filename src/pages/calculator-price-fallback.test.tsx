// /calculator 的「装不下就不给数」纪律（ADR-0052 §公开面 / docs/landing-calculator.md）：
// 读者声明的负载若在平台公开的负载包络之外，页面**不给数**，也不写破折号 ——
// 破折号是死数，读者看不出是装不下还是页面坏了。回落语是「按需报价」，
// 同时倍数句与差额一起撤下（没有分母就没有倍数），自建那一侧照旧算数（六项明细仍在）。
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { Calculator } from './Calculator'
import { useAuth } from '@/stores/auth'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    // 假 t 吐 key 名 —— 断言落在「这个面渲染了哪句话」上，而不是落在文案上
    useTranslation: () => ({
      t: (k: string) => k,
      i18n: { language: 'zh' },
    }),
  }
})

// 匿名漏斗计数会真的发请求；本页的数字一个都不经网络，这里把它掐掉。
vi.mock('@/lib/report', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/report')>()
  return { ...actual, reportFunnelStep: vi.fn() }
})

// jsdom 没有 matchMedia —— 主题开关读它。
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

function mount() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <MemoryRouter initialEntries={['/calculator']}>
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

/** React 的受控 <select>：必须走原生 value setter + change 事件，否则 React 的值追踪会吞掉这次改动。 */
function setSelect(id: string, value: string) {
  const el = document.getElementById(id) as HTMLSelectElement | null
  if (!el) throw new Error(`no select #${id}`)
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value')?.set
  setter?.call(el, value)
  act(() => {
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

beforeEach(() => {
  act(() => {
    useAuth.setState({ user: null, refresh: async () => {} } as never)
  })
})

afterEach(() => {
  while (mounted.length) mounted.pop()!()
})

describe('/calculator 装不下的负载', () => {
  it('包络内的负载给价，并给倍数句与差额', () => {
    const { text } = mount()
    // 7B · 32K · 8 并发 · 包月 = ¥9,734（发布费率卡里的 c3 价类）
    expect(text()).toContain('9,734')
    expect(text()).toContain('calculator.ratioNote')
    expect(text()).toContain('calculator.differenceLabel')
    expect(text()).not.toContain('calculator.priceUnavailable')
  })

  it('装不下的负载不给数：写「按需报价」，倍数句与差额一起撤下，自建那一侧照旧', () => {
    const { text } = mount()
    setSelect('calc-model-size', '200')
    setSelect('calc-context', '262144')
    setSelect('calc-concurrency', '64')

    // 不给数：这一格没有任何发布价金额，也没有破折号
    expect(text()).toContain('calculator.priceUnavailable')
    expect(text()).toContain('calculator.priceUnavailableNote')
    expect(text()).not.toContain('134,784')
    expect(text()).not.toContain('—')

    // 没有分母就没有倍数：结论句与差额一起撤下（不代之以反向陈述）
    expect(text()).not.toContain('calculator.ratioNote')
    expect(text()).not.toContain('calculator.differenceLabel')

    // 读者那一侧照旧算数：自建现金合计与六项明细仍在（永远是读者唯一可核的那一半）
    expect(text()).toContain('calculator.shTotalLabel')
    expect(text()).toContain('calculator.breakdownTitle')
    expect(text()).toContain('13,658')
  })
})
