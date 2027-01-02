import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import { flush, flushTask, makeQueryClient, withQueryClient } from '@/test/testkit'
import { formatPrice } from '@/lib/format'
import {
  PUBLIC_TABLE_ASSUMPTION,
  publicSizeIntervals,
  publicPriceCents,
  publicTableStartingRow,
  PUBLIC_RATE_CARD_PUBLISHED_AT,
} from '@/lib/publicRateCard'
import { PricingSection } from './landing/pricing'
import { DeliverySection } from './landing/delivery'

const mounted: Array<() => void> = []

async function mountPricing(onOpenContact: () => void = () => {}) {
  await i18n.changeLanguage('zh')
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      withQueryClient(makeQueryClient())(
        <MemoryRouter initialEntries={['/']}>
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

async function mountDelivery(onOpenContact: () => void = () => {}) {
  await i18n.changeLanguage('zh')
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      withQueryClient(makeQueryClient())(
        <MemoryRouter initialEntries={['/']}>
          <DeliverySection onOpenContact={onOpenContact} />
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

const rowsOf = (container: HTMLElement) => [...container.querySelectorAll('#pricing [role="tabpanel"] li')]

const tabsOf = (container: HTMLElement) => [...container.querySelectorAll<HTMLButtonElement>('#pricing [role="tab"]')]

function setSelect(id: string, value: string) {
  const el = document.getElementById(id) as HTMLSelectElement | null
  if (!el) throw new Error(`no select #${id}`)
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value')?.set
  setter?.call(el, value)
  act(() => {
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

describe('落地页价目表的形状', () => {
  afterEach(() => {
    while (mounted.length) mounted.pop()!()
  })

  it('一行 = 一个规格区间，行标签是区间上界', async () => {
    const container = await mountPricing()
    const intervals = publicSizeIntervals()
    const rows = rowsOf(container)
    expect(rows).toHaveLength(intervals.length)
    expect(rows.map((row) => row.firstElementChild?.textContent?.trim())).toEqual(
      intervals.map((interval) => `≤${interval.maxSizeB}B`),
    )
  })

  it('常见规模逐行展示，暂无发布价的档位进入带参数的询价计算器', async () => {
    const container = await mountPricing()
    const rows = rowsOf(container)

    expect(rows.map((row) => row.firstElementChild?.textContent?.trim())).toEqual(['≤3B', '≤13B', '≤30B', '≤40B', '≤60B'])
    const quoteLinks = [...container.querySelectorAll<HTMLAnchorElement>('#pricing [role="tabpanel"] a')]
    expect(quoteLinks).toHaveLength(2)
    expect(quoteLinks.every((link) => link.textContent?.trim() === '按需报价')).toBe(true)
    expect(quoteLinks.every((link) => link.getAttribute('href') === '/calculator')).toBe(true)
  })

  it('屏上价格数 = 有价的行数：一次只显示一个时长档，不是 20 个格子', async () => {
    const container = await mountPricing()
    const rows = rowsOf(container)
    const panel = container.querySelector('#pricing [role="tabpanel"]')
    const isAmount = (node: Element) => /¥\s?[\d,]+/.test(node.textContent ?? '')
    const priced = publicSizeIntervals().filter((interval) => interval.prices.length > 0)
    for (const row of rows) {
      const amounts = [...row.querySelectorAll('span')].filter(isAmount)
      expect(amounts.length).toBeLessThanOrEqual(1)
    }
    expect([...panel!.querySelectorAll('span')].filter(isAmount)).toHaveLength(priced.length)
    expect(container.querySelector('#pricing table')).toBeNull()
  })

  it('四个时长档都在，切档后价格跟着换', async () => {
    const container = await mountPricing()
    const tabs = tabsOf(container)
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual(['包天', '包周', '包月', '包季'])

    const first = publicSizeIntervals()[0]!
    const monthTab = tabs[2]!
    act(() => {
      monthTab.click()
    })
    await flush()

    const monthPrice = first.prices.find((p) => p.tier === 'month')!
    expect(rowsOf(container)[0]!.lastElementChild?.textContent?.trim()).toBe(formatPrice(monthPrice.cents / 100))
  })

  it('折合日均是面向客户的实际金额：按到分显示，不取整', async () => {
    const container = await mountPricing()
    const tabs = tabsOf(container)
    act(() => {
      tabs[2]!.click()
    })
    await flush()

    const first = publicSizeIntervals()[0]!
    const monthPrice = first.prices.find((p) => p.tier === 'month')!
    const dailyText = formatPrice(monthPrice.cents / 100 / 30)
    expect(container.textContent).toContain(dailyText)
  })

  it('默认档是包天 —— 公开价是起价，默认态不给更长承诺的暗示', async () => {
    const container = await mountPricing()
    const tabs = tabsOf(container)
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true')
    expect(tabs.slice(1).every((tab) => tab.getAttribute('aria-selected') === 'false')).toBe(true)

    const first = publicSizeIntervals()[0]!
    const dayPrice = first.prices.find((p) => p.tier === 'day')!
    expect(rowsOf(container)[0]!.lastElementChild?.textContent?.trim()).toBe(formatPrice(dayPrice.cents / 100))
  })

  it('假设负载写在表头（价目行之前），并说清第一行对应起价负载', async () => {
    const container = await mountPricing()
    const assumptionLabel = `${PUBLIC_TABLE_ASSUMPTION.contextTokens / 1024}K`
    const note = [...container.querySelectorAll('#pricing p')].find((p) => p.textContent?.includes(assumptionLabel))
    expect(note).toBeDefined()

    const firstRow = rowsOf(container)[0]!
    expect(note!.compareDocumentPosition(firstRow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    expect(note!.textContent).toContain('表格第一行对应起价负载')
  })

  it('表头点名第一行对应的起价负载', async () => {
    const start = publicTableStartingRow()
    expect(start).not.toBeNull()
    expect(start!.maxSizeB).toBe(publicSizeIntervals()[0]!.maxSizeB)

    const container = await mountPricing()
    const assumptionLabel = `${PUBLIC_TABLE_ASSUMPTION.contextTokens / 1024}K`
    const note = [...container.querySelectorAll('#pricing p')].find((p) => p.textContent?.includes(assumptionLabel))
    expect(note).toBeDefined()
    expect(note!.textContent).toContain(`${start!.workload.modelSizeB}B 模型`)
    expect(note!.textContent).toContain(`${start!.workload.contextTokens / 1024}K 上下文`)
    expect(note!.textContent).toContain(`${start!.workload.peakConcurrency} 路并发`)
  })

  it('价目表写明这一代价格的发布日，日期就是生成物里的那个', async () => {
    const container = await mountPricing()
    const line = [...container.querySelectorAll('#pricing p')].find((p) => p.textContent?.includes('价格表发布于'))
    expect(line).toBeDefined()
    expect(line!.textContent).toContain(PUBLIC_RATE_CARD_PUBLISHED_AT)
    expect(PUBLIC_RATE_CARD_PUBLISHED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('快速询价按负载读同一费率卡，装不下时转为联系', async () => {
    const onOpenContact = vi.fn()
    const container = await mountPricing(onOpenContact)
    const start = publicTableStartingRow()!
    setSelect('quick-model-size', String(start.workload.modelSizeB))
    setSelect('quick-context', String(start.workload.contextTokens))
    setSelect('quick-concurrency', String(start.workload.peakConcurrency))
    setSelect('quick-term', 'month')
    const cents = publicPriceCents(start.workload, 'month')
    expect(cents).toBeDefined()
    expect(container.textContent).toContain(formatPrice(cents! / 100))

    setSelect('quick-model-size', '40')
    setSelect('quick-context', '1048576')
    setSelect('quick-concurrency', '64')
    expect(container.textContent).toContain('该负载暂无发布价')
    const contact = [...container.querySelectorAll<HTMLButtonElement>('#pricing button')].find((button) => button.textContent?.includes('询价'))
    expect(contact).toBeDefined()
    act(() => contact!.click())
    expect(onOpenContact).toHaveBeenCalledTimes(1)
  })

  it('透明定价区并列展示专享推理、微调训练与同题评测，并导向独立企业交付分节', async () => {
    const container = await mountPricing()
    expect(container.querySelector('#cloud-pricing')).not.toBeNull()
    expect(container.querySelector('#delivery-matrix')).toBeNull()
    expect(container.textContent).toContain('专享推理')
    expect(container.textContent).toContain('微调训练')
    expect(container.textContent).toContain('按作业结算')
    expect(container.textContent).toContain('同题评测')
    expect(container.textContent).toContain('按次结算')
    expect(container.textContent).toContain('可选托管')
    expect(container.textContent).toContain('训练完成后结算')
    expect(container.textContent).toContain('报告完成时结算')
    expect(container.textContent).toContain('提交时重新计价，金额可能高于预估')
    expect(container.textContent).toContain('已绑定预付包期的训练任务不另行收费')
    expect(container.textContent).not.toContain('预付期内不另行收费')
    expect(container.textContent).toContain('评测：默认按量计费')
    expect(container.textContent).toContain('锁价档封顶提交报价')
    expect(container.textContent).not.toContain('已完成的版本照常计费')
    expect(container.textContent).not.toContain('确认预估价')
    expect(container.textContent).not.toContain('按实际用量实扣')
    expect(container.querySelector('a[href="/enterprise#delivery"]')).not.toBeNull()
  })

  it('独立企业项目制交付分节展示双主推方案并支持按轨预约', async () => {
    const onOpenContact = vi.fn()
    const container = await mountDelivery(onOpenContact)
    expect(container.querySelector('#delivery')).not.toBeNull()
    expect(container.querySelector('#delivery-matrix')).not.toBeNull()
    expect(container.textContent).toContain('云端独占隔离服务')
    expect(container.textContent).toContain('云端代训与验收打包移交')
    const cta = [...container.querySelectorAll<HTMLButtonElement>('#delivery-matrix button')].find((b) =>
      b.textContent?.includes('预约云端独占方案'),
    )
    expect(cta).toBeDefined()
    act(() => cta!.click())
    expect(onOpenContact).toHaveBeenCalledWith({ track: 'cloudDedicated' })
  })
})
