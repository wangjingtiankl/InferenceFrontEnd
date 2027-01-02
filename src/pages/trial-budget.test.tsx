import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import { flush, flushTask, makeQueryClient, withQueryClient } from '@/test/testkit'
import { PricingSection } from './landing/pricing'
import { TestRecords } from './landing/HeroCompare'

const mounted: Array<() => void> = []

async function mountPricing(onOpenContact: () => void = () => {}) {
  await i18n.changeLanguage('zh')
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      withQueryClient(makeQueryClient())(
        <MemoryRouter initialEntries={['/pricing']}>
          <PricingSection onOpenContact={onOpenContact} />
        </MemoryRouter>,
      ),
    )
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

async function mountRecords() {
  await i18n.changeLanguage('zh')
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/research']}>
        <TestRecords />
      </MemoryRouter>,
    )
  })
  await flush()
  mounted.push(() =>
    act(() => {
      root.unmount()
      container.remove()
    }),
  )
  return container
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

describe('首次试验预算工具', () => {
  afterEach(() => {
    while (mounted.length) mounted.pop()!()
  })

  it('报价未填时总预算不按 0 计算', async () => {
    const container = await mountPricing()
    const total = container.querySelector('#trial-budget-total')
    expect(total?.textContent).toContain('未知不按 0 计算')
    expect(total?.textContent).not.toContain('¥0')
  })

  it('填入训练与每版评测报价后，双版合计等于训练加两版评测，切单版只算一版', async () => {
    const container = await mountPricing()
    setInput('trial-budget-training', '200')
    setInput('trial-budget-eval', '3')
    await flush()
    expect(container.querySelector('#trial-budget-total')?.textContent).toContain('206')
    const modeButton = [...container.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent?.trim() === '单版')
    expect(modeButton).toBeDefined()
    act(() => modeButton!.click())
    await flush()
    expect(container.querySelector('#trial-budget-total')?.textContent).toContain('203')
    expect(container.querySelector('#trial-budget-total')?.textContent).not.toContain('206')
  })

  it('负数报价报错且不给出总预算，申请时带入预算摘要', async () => {
    const onOpenContact = vi.fn()
    const container = await mountPricing(onOpenContact)
    setInput('trial-budget-training', '-5')
    setInput('trial-budget-eval', '3')
    await flush()
    expect(container.textContent).toContain('请输入 0 或以上的金额')
    expect(container.querySelector('#trial-budget-total')?.textContent).toContain('未知不按 0 计算')
    setInput('trial-budget-training', '200')
    await flush()
    const cta = [...container.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent?.includes('带预算申请首次试验'))
    expect(cta).toBeDefined()
    act(() => cta!.click())
    expect(onOpenContact).toHaveBeenCalledTimes(1)
    expect(onOpenContact.mock.calls[0]![0].task).toContain('试验总预算')
  })
})

describe('实际试验记录', () => {
  afterEach(() => {
    while (mounted.length) mounted.pop()!()
  })

  it('区分内部实测与合成示例，写明样本留出、成本、失败与验收决定', async () => {
    const container = await mountRecords()
    const text = container.textContent ?? ''
    expect(text).toContain('不是客户业务案例')
    expect(text).toContain('8/24')
    expect(text).toContain('没有留出独立样本')
    expect(text).toContain('基座 0/5、候选 0/5')
    expect(text).toContain('保留原版本')
    expect(text).toContain('来源：2026-12-28')
    expect(text).toContain('来源：2026-12-27')
    expect(text).toContain('逐题复查')
  })
})
