import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import { flush, flushTask, makeQueryClient, withQueryClient } from '@/test/testkit'
import { PricingSection } from './landing/pricing'
import { TestRecords } from './landing/HeroCompare'
import { ContactOptions } from '@/components/ContactOptions'
import type { ContactInquiry } from './landing/content'

const mounted: Array<() => void> = []

async function mountPricing(onOpenContact: (inquiry?: ContactInquiry) => void = () => {}) {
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

async function mountNode(node: React.ReactNode) {
  await i18n.changeLanguage('zh')
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(<MemoryRouter initialEntries={['/']}>{node}</MemoryRouter>)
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

const buttonByText = (container: HTMLElement, text: string) =>
  [...container.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent?.includes(text))

describe('首次试验预算工具', () => {
  afterEach(() => {
    while (mounted.length) mounted.pop()!()
  })

  it('报价未填时显示缺报价状态，入口为咨询获取报价', async () => {
    const container = await mountPricing()
    const total = container.querySelector('#trial-budget-total')
    expect(total?.textContent).toContain('未知不按 0 计算')
    expect(total?.textContent).not.toContain('¥0')
    expect(buttonByText(container, '咨询获取报价')).toBeDefined()
    expect(buttonByText(container, '带预算申请首次试验')).toBeUndefined()
  })

  it('填入训练与整次评测总报价后直接合计，不再按版本乘倍数', async () => {
    const container = await mountPricing()
    setInput('trial-budget-training', '200')
    setInput('trial-budget-eval', '3')
    await flush()
    expect(container.querySelector('#trial-budget-total')?.textContent).toContain('203')
    expect(container.querySelector('#trial-budget-total')?.textContent).not.toContain('206')
  })

  it('分版模式下基座与候选可以不同价，合计为训练加两版之和', async () => {
    const container = await mountPricing()
    const split = buttonByText(container, '分版报价')
    expect(split).toBeDefined()
    act(() => split!.click())
    await flush()
    setInput('trial-budget-training', '200')
    setInput('trial-budget-eval-base', '3')
    setInput('trial-budget-eval-candidate', '5')
    await flush()
    expect(container.querySelector('#trial-budget-total')?.textContent).toContain('208')
  })

  it('非法金额明确报错、禁用带预算入口且不显示虚假总价', async () => {
    const container = await mountPricing()
    setInput('trial-budget-training', '-5')
    setInput('trial-budget-eval', '3')
    await flush()
    expect(container.textContent).toContain('请输入 0 或以上的金额')
    expect(container.querySelector('#trial-budget-total')?.textContent).toContain('先纠正上面的输入')
    const cta = buttonByText(container, '带预算申请首次试验')
    expect(cta?.disabled).toBe(true)
  })

  it('填入 0 是有效金额，计入合计并可带预算申请', async () => {
    const onOpenContact = vi.fn()
    const container = await mountPricing(onOpenContact)
    setInput('trial-budget-training', '0')
    setInput('trial-budget-eval', '0')
    await flush()
    expect(container.querySelector('#trial-budget-total')?.textContent).toContain('¥0')
    const cta = buttonByText(container, '带预算申请首次试验')
    expect(cta?.disabled).toBe(false)
    act(() => cta!.click())
    expect(onOpenContact).toHaveBeenCalledTimes(1)
    const arg = onOpenContact.mock.calls[0]![0] as ContactInquiry
    expect(arg.intent).toBe('trial')
    expect(arg.task).toBeUndefined()
    expect(arg.budgetSummary).toContain('试验总预算')
    expect(arg.budgetSummary).toContain('访客填入的预估')
  })

  it('只填部分报价时咨询入口不带伪总价', async () => {
    const onOpenContact = vi.fn()
    const container = await mountPricing(onOpenContact)
    setInput('trial-budget-training', '200')
    await flush()
    const cta = buttonByText(container, '咨询获取报价')
    expect(cta).toBeDefined()
    act(() => cta!.click())
    const arg = onOpenContact.mock.calls[0]![0] as ContactInquiry
    expect(arg.intent).toBe('trial')
    expect(arg.task).toBeUndefined()
    expect(arg.budgetSummary).toContain('训练一次')
    expect(arg.budgetSummary).not.toContain('试验总预算')
  })
})

describe('联系摘要的意图隔离', () => {
  afterEach(() => {
    while (mounted.length) mounted.pop()!()
  })

  it('试验预算单独成块，不进业务需求框，合作方式默认尚未确定', async () => {
    const container = await mountNode(
      <ContactOptions inquiry={{ intent: 'trial', budgetSummary: '访客填入的预估摘要' }} />,
    )
    const textarea = container.querySelector('textarea')
    expect(textarea?.value).toBe('')
    expect(container.textContent).toContain('试验预算（访客填入的预估）')
    expect(container.textContent).toContain('访客填入的预估摘要')
    expect(container.textContent).toContain('尚未确定')
    const undecided = [...container.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent?.trim() === '尚未确定')
    expect(undecided?.getAttribute('aria-pressed')).toBe('true')
  })

  it('明确托管询价保留所选合作方式且没有试验预算块', async () => {
    const container = await mountNode(
      <ContactOptions inquiry={{ track: 'selfServe', modelSizeB: 7, contextTokens: 8192, peakConcurrency: 1, tier: 'day' }} />,
    )
    expect(container.textContent).not.toContain('试验预算（访客填入的预估）')
    const selfServe = [...container.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent?.includes('自助'))
    expect(selfServe?.getAttribute('aria-pressed')).toBe('true')
  })
})

describe('实际试验记录', () => {
  afterEach(() => {
    while (mounted.length) mounted.pop()!()
  })

  it('写明样本留出、真实扣款拆分与建议下一步，不用内部术语', async () => {
    const container = await mountNode(<TestRecords />)
    const text = container.textContent ?? ''
    expect(text).toContain('不是客户业务案例')
    expect(text).toContain('8/24')
    expect(text).toContain('没有留出独立样本')
    expect(text).toContain('基座 0/5、候选 0/5')
    expect(text).toContain('建议下一步')
    expect(text).toContain('¥0.03 + ¥0.03 + ¥0.02 + ¥0')
    expect(text).toContain('不足 1 分，实际扣款 0 分')
    expect(text).toContain('2026-12-28 内部试验归档')
    expect(text).toContain('2026-12-27 内部试验归档')
    expect(text).toContain('逐题复查')
    expect(text).not.toContain('Dogfood')
    expect(text).not.toContain('单腿')
    expect(text).not.toContain('双腿')
    expect(text).not.toContain('候选腿')
    expect(text).not.toContain('来源：来源')
  })
})
