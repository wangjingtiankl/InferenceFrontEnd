// 落地页块 04 价目表的形状守卫（2026-10-21 立，同日两次改判：价目表 → 规格区间，
// 矩阵 → 时长档切换 + 单列清单）。
//
// 事故形态（两次，都是读者先看见、机器看不见的）：
// ① 模型规模阶梯有八档，但公开价按**价类**发布 —— 0.5B / 1B / 3B 落在同一个价类。
//    逐档列出时同一行数字连着抄三遍：读者看到的是一张在重复自己的表。
// ② 5×4 的矩阵一次摊 20 个价格，读者要自己在格子里找「我的规模落在哪一行、这个
//    时长多少钱」。屏上数字是这一块被抱怨过的地方 —— 于是时长档改成读者自己选的一档。
//
// 这条守卫钉的是**渲染出来的形状**：行数 = 区间的条数、行标签是区间上界、屏上价格
// 数 = 行数（不是行数 × 时长档数）、四个时长档都可切且切了价跟着换、默认档是包天。
// 有人把页面改回 `PUBLIC_SIZE_LADDER.map(...)` 或改回并排矩阵时它会红。
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import { flush, flushTask, makeQueryClient, withQueryClient } from '@/test/testkit'
import { formatCnyWhole } from '@/lib/format'
import {
  publicPriceCents,
  publicSizeIntervals,
  publicStartingPrices,
  publicStartingWorkload,
  PUBLIC_RATE_CARD_PUBLISHED_AT,
} from '@/lib/publicRateCard'
import { PricingSection } from './landing/pricing'

const mounted: Array<() => void> = []

async function mountPricing() {
  await i18n.changeLanguage('zh')
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      withQueryClient(makeQueryClient())(
        <MemoryRouter initialEntries={['/']}>
          <PricingSection />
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

/** 价目面板里的行（每个规格区间一行）。 */
const rowsOf = (container: HTMLElement) => [...container.querySelectorAll('#pricing [role="tabpanel"] li')]

/** 时长档按钮（tablist 里的 tab）。 */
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

  it('屏上价格数 = 有价的行数：一次只显示一个时长档，不是 20 个格子', async () => {
    const container = await mountPricing()
    const rows = rowsOf(container)
    const panel = container.querySelector('#pricing [role="tabpanel"]')
    // 屏上的金额个数 —— 每一行一个，时长档由读者点，四个档不同时摊开。
    const isAmount = (node: Element) => /¥\s?[\d,]+/.test(node.textContent ?? '')
    // 平台没有实测的规格档**不发布价**，那一行写「按需报价」（ADR-0074）——
    // 它不贡献金额，但那一行仍然在表上（读者要看见自己落在哪一档）。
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
    // 行内结构：规格 · 读屏用的时长档 · 价 —— 末尾那个数就是这一档的价。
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

  // gh #63 第 2 问（2026-10-25 决定）：首屏保留全卡最小（¥112），价目表在**表头**
  // 写清口径 —— 表里这一列按 32K/8 算，首屏那个数按最轻负载算，两者不是同一点。
  // 口径句必须排在价目行**之前**：读者自上而下读，数在前口径在后就已经晚了。
  it('假设负载写在表头（价目行之前），并说清首屏起价与表里的价不是同一点', async () => {
    const container = await mountPricing()
    const note = [...container.querySelectorAll('#pricing p')].find((p) => p.textContent?.includes('32K'))
    expect(note).toBeDefined()

    const firstRow = rowsOf(container)[0]!
    expect(note!.compareDocumentPosition(firstRow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    // 口径句自己也要把两处口径的关系说出来（首屏起价按最轻负载算 → 不高于表里任何一行）
    expect(note!.textContent).toContain('最轻的负载')
  })

  // gh #72：首屏的「¥112 起」必须可报价 —— 只说「最轻的负载」读者没法把它和
  // 「≤3B ¥225 那一行」对上（同一个价类阶梯上两个不同的声明点）。口径句点名到
  // 三个数，读者才能照着去控制台报价。
  it('表头点名首屏起价买得到的那条负载，且它就是全体价类的最小值', async () => {
    const start = publicStartingWorkload()
    expect(start).not.toBeNull()
    // 点名的点必须真的报出起价 —— 否则文案讲的是另一个价。
    expect(publicPriceCents(start!, 'day')).toBe(publicStartingPrices()?.day)

    const container = await mountPricing()
    const note = [...container.querySelectorAll('#pricing p')].find((p) => p.textContent?.includes('32K'))
    expect(note).toBeDefined()
    expect(note!.textContent).toContain(`${start!.modelSizeB}B 模型`)
    expect(note!.textContent).toContain(`${start!.contextTokens / 1024}K 上下文`)
    expect(note!.textContent).toContain(`${start!.peakConcurrency} 路并发`)
  })

  // gh #63-③（2026-10-25 决定）：价目表上写明这一代价格是哪天发布的 —— 读者看到的
  // 是缓存里的那一代页面，没有这个日期就分不出自己看的是不是现价。那个日期来自生成物
  // （价格内容不变则日期不变），不是构建日：构建日每次都变，说不了价格的事。
  it('价目表写明这一代价格的发布日，日期就是生成物里的那个', async () => {
    const container = await mountPricing()
    const line = [...container.querySelectorAll('#pricing p')].find((p) => p.textContent?.includes('价格表发布于'))
    expect(line).toBeDefined()
    expect(line!.textContent).toContain(PUBLIC_RATE_CARD_PUBLISHED_AT)
    // 那个日期得是日期本身（不是构建日、不是「今天」这种每天变的东西）。
    expect(PUBLIC_RATE_CARD_PUBLISHED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
