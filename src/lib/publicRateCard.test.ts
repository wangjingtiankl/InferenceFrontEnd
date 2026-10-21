// 公开面费率卡的守卫（ADR-0052 §公开面，2026-10-21）。
//
// 公开面只发布「声明的负载 → 发布价」：档位、卡数、卡型、费率、乘数、窗口秒数一个都
// 不许出现在公开面的源码或产物里。这份测试就是那道守卫 —— 它可以在测试文件里写出
// 机器词汇（测试不入 bundle），但公开面自己的文件里一个字都不许有。
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PUBLIC_RATE_CARD } from './publicRateCard.generated'
import {
  publicClassKey,
  publicPointIndex,
  publicPriceCents,
  publicSizeIntervals,
  publicSizeRowPrices,
  publicStartingPrices,
  publicTierPrices,
  type PublicWorkload,
} from './publicRateCard'

/** 机器词汇 —— 只存在于本测试里（测试不入 bundle）。 */
const MACHINE_VOCABULARY = [
  "'24G'",
  "'48G'",
  "'80G'",
  "'96G'",
  "'80G-H'",
  'A100',
  'A800',
  'A10G',
  'H100',
  'H800',
  'L40S',
  'H20',
  'pricePerGpuSecond',
  'pricePerGpuHour',
  'gpuType',
  'gpuCount',
]

/** 公开面的源码文件 —— 这些文件里不许出现任何机器事实。 */
const PUBLIC_SURFACE_FILES = [
  'src/lib/publicRateCard.ts',
  'src/lib/publicRateCard.generated.ts',
  'src/lib/tcoCalculator.ts',
  'src/pages/Calculator.tsx',
  'src/pages/landing/pricing.tsx',
  'src/pages/landing/compare.tsx',
  'src/pages/landing/hero.tsx',
]

describe('公开面的价格真源 —— 平台自己生成的费率卡', () => {
  it('价类是不透明的：只有 c1…cN 的键，不泄露是哪一档、几张卡', () => {
    const keys = Object.keys(PUBLIC_RATE_CARD.classes)
    expect(keys.length).toBeGreaterThan(0)
    for (const key of keys) {
      expect(key, `价类键 ${key} 不是不透明键`).toMatch(/^c\d+$/)
    }
    // 点位引用的每一个价类都存在
    for (const point of PUBLIC_RATE_CARD.points) {
      if (point === null) continue
      expect(keys).toContain(point)
    }
  })

  it('每个价类在四个时长窗上都有全含价（缺一窗 = 半张表）', () => {
    for (const [key, prices] of Object.entries(PUBLIC_RATE_CARD.classes)) {
      for (const tier of ['day', 'week', 'month', 'quarter'] as const) {
        expect(prices[tier], `${key}.${tier} 缺发布价`).toBeTypeOf('number')
        expect(prices[tier]).toBeGreaterThan(0)
      }
    }
  })

  it('点位下标与阶梯布局一致（改布局会在这里露馅）', () => {
    const { sizeLadder, contextLadder, concurrencyLadder } = PUBLIC_RATE_CARD
    expect(PUBLIC_RATE_CARD.points).toHaveLength(sizeLadder.length * contextLadder.length * concurrencyLadder.length)
    expect(publicPointIndex(0, 0, 0)).toBe(0)
    expect(publicPointIndex(1, 0, 0)).toBe(contextLadder.length * concurrencyLadder.length)
    expect(publicPointIndex(0, 1, 0)).toBe(concurrencyLadder.length)
    expect(publicPointIndex(0, 0, 1)).toBe(1)
  })
})

describe('负载 → 发布价', () => {
  const workload = (modelSizeB: number, contextTokens: number, peakConcurrency: number): PublicWorkload => ({
    modelSizeB,
    contextTokens,
    peakConcurrency,
  })

  it('规格向上取整：4B 与 7B 同价（向上取整到最近一档），3B 更便宜', () => {
    const four = publicTierPrices(workload(4, 32768, 8))
    const seven = publicTierPrices(workload(7, 32768, 8))
    const three = publicTierPrices(workload(3, 32768, 8))
    expect(four.map((p) => p.cents)).toEqual(seven.map((p) => p.cents))
    expect(three.map((p) => p.cents)).not.toEqual(seven.map((p) => p.cents))
  })

  it('更大的负载不会更便宜（规模轴上单调不降）', () => {
    const ladder = PUBLIC_RATE_CARD.sizeLadder
    const months = ladder.map((sizeB) => publicPriceCents(workload(sizeB, 32768, 8), 'month'))
    for (let i = 1; i < months.length; i += 1) {
      expect(months[i], `${ladder[i]}B 比 ${ladder[i - 1]}B 便宜`).toBeGreaterThanOrEqual(months[i - 1] as number)
    }
  })

  it('装不下的负载没有发布价（不猜数：页面退回「按需报价」）', () => {
    const huge = workload(200, 262_144, 64)
    expect(publicClassKey(huge)).toBeNull()
    expect(publicTierPrices(huge)).toEqual([])
    expect(publicPriceCents(huge, 'month')).toBeUndefined()
  })

  it('起价取全体价类的最小值（不同档之间价格不单调，取错会漏掉最便宜的那档）', () => {
    const starting = publicStartingPrices()
    expect(starting).not.toBeNull()
    const days = Object.values(PUBLIC_RATE_CARD.classes).map((c) => c.day)
    const months = Object.values(PUBLIC_RATE_CARD.classes).map((c) => c.month)
    expect(starting?.day).toBe(Math.min(...days))
    expect(starting?.month).toBe(Math.min(...months))
  })

  it('落地页价目表的每一行都在表头声明的假设下取价（表与计算器同源）', () => {
    for (const sizeB of PUBLIC_RATE_CARD.sizeLadder) {
      const row = publicSizeRowPrices(sizeB)
      expect(row.map((p) => p.tier)).toEqual(['day', 'week', 'month', 'quarter'])
      // 同一行在自己的假设下 = 同负载按假设取价
      expect(row.map((p) => p.cents)).toEqual(
        publicTierPrices(workload(sizeB, 32768, 8)).map((p) => p.cents),
      )
    }
  })
})

describe('价目表的行 —— 相邻同价档合并成一个规格区间', () => {
  it('每一档都落进且只落进一个区间，区间的标签是上界，区间内的价就是那一档的价', () => {
    const intervals = publicSizeIntervals()
    expect(intervals.length).toBeGreaterThan(0)
    expect(intervals.length).toBeLessThanOrEqual(PUBLIC_RATE_CARD.sizeLadder.length)
    // 标签取区间上界：它必须在阶梯上，且逐条递增
    for (const interval of intervals) expect(PUBLIC_RATE_CARD.sizeLadder).toContain(interval.maxSizeB)
    for (let i = 1; i < intervals.length; i += 1) {
      expect(intervals[i]!.maxSizeB).toBeGreaterThan(intervals[i - 1]!.maxSizeB)
    }
    // 每一档都落进恰好一个区间（区间 = 阶梯的连续切分），且那一档的价等于这个区间的价 ——
    // 合并只是把同一行数字抄一遍的档并进一个区间，不改任何一个规格的公开价。
    for (const sizeB of PUBLIC_RATE_CARD.sizeLadder) {
      const owner = intervals.find((interval) => interval.maxSizeB >= sizeB)
      expect(owner, `${sizeB}B 没有落进任何一个区间`).toBeDefined()
      expect(publicSizeRowPrices(sizeB).map((p) => p.cents)).toEqual(owner!.prices.map((p) => p.cents))
    }
  })

  it('相邻两个区间的价不相同（价散开了就合并不了——不许留下两行一样的数字）', () => {
    const intervals = publicSizeIntervals()
    for (let i = 1; i < intervals.length; i += 1) {
      expect(intervals[i]!.prices.map((p) => p.cents)).not.toEqual(intervals[i - 1]!.prices.map((p) => p.cents))
    }
  })

  it('区间比阶梯短（阶梯上今天有同价档，合并才有意义）', () => {
    expect(publicSizeIntervals().length).toBeLessThan(PUBLIC_RATE_CARD.sizeLadder.length)
  })
})

describe('守卫：公开面不出现任何机器事实', () => {
  it('公开面的源码文件里没有档位键、卡型名、费率字段', () => {
    for (const file of PUBLIC_SURFACE_FILES) {
      const source = readFileSync(resolve(process.cwd(), file), 'utf8')
      for (const token of MACHINE_VOCABULARY) {
        expect(source.includes(token), `${file} 里出现了机器事实「${token}」`).toBe(false)
      }
    }
  })
})
