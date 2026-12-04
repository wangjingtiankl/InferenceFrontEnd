import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import { flush, flushTask, makeQueryClient, withQueryClient } from '@/test/testkit'
import { formatCnyWhole } from '@/lib/format'
import {
  publicSizeIntervals,
  publicTableStartingRow,
  PUBLIC_RATE_CARD_PUBLISHED_AT,
} from '@/lib/publicRateCard'
import { PricingSection } from './landing/pricing'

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

const rowsOf = (container: HTMLElement) => [...container.querySelectorAll('#pricing [role="tabpanel"] li')]

const tabsOf = (container: HTMLElement) => [...container.querySelectorAll<HTMLButtonElement>('#pricing [role="tab"]')]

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

  it('常见规模逐行展示，暂无发布价的档位可直接进入询价', async () => {
    const onOpenContact = vi.fn()
    const container = await mountPricing(onOpenContact)
    const rows = rowsOf(container)

    expect(rows.map((row) => row.firstElementChild?.textContent?.trim())).toEqual(['≤3B', '≤7B', '≤13B', '≤30B', '≤40B'])
    const quoteButtons = [...container.querySelectorAll<HTMLButtonElement>('#pricing [role="tabpanel"] button')]
    expect(quoteButtons).toHaveLength(4)
    expect(quoteButtons.every((button) => button.textContent?.trim() === '按需报价')).toBe(true)

    act(() => {
      quoteButtons[0]!.click()
    })
    expect(onOpenContact).toHaveBeenCalledTimes(1)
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
    expect(rowsOf(container)[0]!.lastElementChild?.textContent?.trim()).toBe(formatCnyWhole(monthPrice.cents / 100))
  })

  it('默认档是包天 —— 公开价是起价，默认态不给更长承诺的暗示', async () => {
    const container = await mountPricing()
    const tabs = tabsOf(container)
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true')
    expect(tabs.slice(1).every((tab) => tab.getAttribute('aria-selected') === 'false')).toBe(true)

    const first = publicSizeIntervals()[0]!
    const dayPrice = first.prices.find((p) => p.tier === 'day')!
    expect(rowsOf(container)[0]!.lastElementChild?.textContent?.trim()).toBe(formatCnyWhole(dayPrice.cents / 100))
  })

  it('假设负载写在表头（价目行之前），并说清首屏起价对应第一行', async () => {
    const container = await mountPricing()
    const note = [...container.querySelectorAll('#pricing p')].find((p) => p.textContent?.includes('32K'))
    expect(note).toBeDefined()

    const firstRow = rowsOf(container)[0]!
    expect(note!.compareDocumentPosition(firstRow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    expect(note!.textContent).toContain('首屏起价对应下面第一行')
  })

  it('表头点名首屏起价对应的第一行负载', async () => {
    const start = publicTableStartingRow()
    expect(start).not.toBeNull()
    expect(start!.maxSizeB).toBe(publicSizeIntervals()[0]!.maxSizeB)

    const container = await mountPricing()
    const note = [...container.querySelectorAll('#pricing p')].find((p) => p.textContent?.includes('32K'))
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
})
