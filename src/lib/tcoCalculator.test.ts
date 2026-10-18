import { describe, expect, it } from 'vitest'
import { PACKAGE_BAND_ORDER, RESERVED_TIER_ORDER, reservedPackagePriceCents, type PackageCards } from './reservedPackages'
import {
  CALC_ASSUMPTIONS,
  estimateMigration,
  estimateSelfHostCost,
  monthlyComparison,
  RENT_BASIS,
  RENT_POINT_VALUE_PROVENANCE,
  SELF_HOST_BANDS,
  SELF_HOST_SHAPES,
  type CalculatorInput,
  type SelfHostBand,
} from './tcoCalculator'

const base: CalculatorInput = { stack: 'cloud-gpu', band: '48G', cards: 1, tier: 'month' }

describe('estimateSelfHostCost — six verifiable lines, no double count', () => {
  it('24G × 1: the six lines and the cash total add up', () => {
    const est = estimateSelfHostCost(1, CALC_ASSUMPTIONS.rentCnyPerCardMonth['24G'])
    const byKey = Object.fromEntries(est.lines.map((l) => [l.key, l]))
    expect(byKey.rent?.cny).toBe(1_600)
    expect(byKey.labor?.cny).toBe(6_250) // 0.25 × ¥25,000
    expect(byKey.driver?.cny).toBe(2_400) // 2 人日 × ¥1,200
    expect(byKey.incident?.cny).toBe(1_800) // 1.5 人日 × ¥1,200
    expect(byKey.coldStart?.cny).toBe(111) // 50 h/月 × (1,600/720)
    expect(byKey.idle?.cny).toBe(1_120) // 70% × rent
    // 闲置浪费是 GPU 月租的拆解，不重复计入
    expect(byKey.idle?.derived).toBe(true)
    expect(est.cashTotalCny).toBe(1_600 + 6_250 + 2_400 + 1_800 + 111)
    expect(est.cashTotalCny).toBe(12_161) // 闲置未重复计入（1120 不在合计里）
  })

  it('机器的钱随卡数线性，人的时间不随卡数动', () => {
    const four = estimateSelfHostCost(4, CALC_ASSUMPTIONS.rentCnyPerCardMonth['80G'])
    expect(four.rentCny).toBe(10_000 * 4)
    expect(four.lines.find((l) => l.key === 'labor')?.cny).toBe(6_250)
    // 运维占比随卡数单调下降：它摊在越来越大的机器钱上
    expect(estimateSelfHostCost(1, 10_000).opsSharePct).toBeGreaterThan(four.opsSharePct)
  })

  it('收显式的每卡月租（破线判定要绑读者填的那个数，不是查表）', () => {
    const cheap = estimateSelfHostCost(1, 1_000)
    const coldStart = cheap.lines.find((l) => l.key === 'coldStart')
    expect(cheap.rentCny).toBe(1_000)
    expect(coldStart?.cny).toBe(69) // round(1,000/720 × 50 h)
    expect(cheap.cashTotalCny).toBe(1_000 + 6_250 + 2_400 + 1_800 + 69)
  })
})

describe('estimateMigration — heuristic legs by current stack', () => {
  it('totals the legs it returns', () => {
    for (const stack of ['public-api', 'cloud-gpu', 'own-server', 'none'] as const) {
      const est = estimateMigration(stack)
      expect(est.legs).toHaveLength(3)
      expect(est.minDays).toBeCloseTo(est.legs.reduce((s, l) => s + l.minDays, 0), 6)
      expect(est.maxDays).toBeCloseTo(est.legs.reduce((s, l) => s + l.maxDays, 0), 6)
      expect(est.maxDays).toBeGreaterThanOrEqual(est.minDays)
    }
    // 已经在公共 API 上 → 迁移最轻
    expect(estimateMigration('public-api').maxDays).toBeLessThan(estimateMigration('own-server').maxDays)
  })
})

describe('monthlyComparison — the one derived surface behind /calculator and the landing hook', () => {
  it('48G × 1 包月：钩子与计算器页的默认值（倍数 2.7×、运维占比 77%）', () => {
    const { selfHost, packageCents, ratio, tierCents } = monthlyComparison(base)
    expect(packageCents).toBe(reservedPackagePriceCents('48G', 1, 'month'))
    expect(tierCents).toBe(reservedPackagePriceCents('48G', 1, 'month'))
    expect(selfHost.cashTotalCny).toBe(13_658)
    expect(selfHost.opsSharePct).toBe(77)
    expect(ratio).toBeCloseTo(2.653, 3)
  })

  it('对照窗口固定为「月」：读者自选包天时，包月价仍是分母', () => {
    const day = monthlyComparison({ ...base, tier: 'day' })
    expect(day.tierCents).toBe(reservedPackagePriceCents('48G', 1, 'day'))
    expect(day.tierCents).not.toBe(day.packageCents)
    expect(day.ratio).toBeCloseTo(2.653, 3) // 分母没跟着选中的档走
    expect(day.tierPrices.map((p) => p.tier)).toEqual([...RESERVED_TIER_ORDER])
  })

  it('读者改月租 ⇒ 自建现金、倍数与运维占比一起动', () => {
    const edited = monthlyComparison({ ...base, rentCnyPerCardMonth: 6_000 })
    expect(edited.rentCnyPerCardMonth).toBe(6_000)
    expect(edited.selfHost.cashTotalCny).toBe(6_000 + 10_450 + 417) // round(6000/720 × 50)
    expect(edited.ratio).toBeCloseTo(edited.selfHost.cashTotalCny / (5_148), 6)
    expect(edited.selfHost.opsSharePct).toBeLessThan(77) // 固定人力摊在更大的机器钱上
  })

  it('非法月租显式落回该档点值，不把 NaN 漏进倍数', () => {
    for (const rent of [Number.NaN, -5, Number.POSITIVE_INFINITY]) {
      expect(monthlyComparison({ ...base, rentCnyPerCardMonth: rent }).rentCnyPerCardMonth).toBe(3_000)
    }
    // 缺省也是点值：落地页钩子给的就是一个形状，不重述租金
    expect(monthlyComparison(base).rentCnyPerCardMonth).toBe(3_000)
  })
})

// 守卫（docs/landing-calculator.md §2.1/§3，裁定 2026-10-18）：倍数句只在自建现金 ≥ 同容量
// 包月价时发出。这张表把「哪些格子有那句、那句话是几倍」钉死 —— 点值、包价或任何一条自建
// 口径改动都会在这里变红，而不是等到某天有人截图说页面上印了一句 0.9 倍。
describe('守卫：逐格破线判定（现金比矩阵）', () => {
  const REVIEWED: Record<string, number | null> = {
    '24G×1': 4.997,
    '24G×2': 2.85,
    '24G×4': 1.777,
    '48G×1': 2.653,
    '48G×2': 1.638,
    '48G×4': 1.131,
    '80G×1': 1.255,
    '80G×2': null,
    '80G×4': null,
    '96G×1': 1.388,
    '96G×2': 1.078,
    '96G×4': null,
  }

  it('每一格的倍数与复核表一致（null = 破线，页面上没有那句）', () => {
    const actual = Object.fromEntries(
      SELF_HOST_SHAPES.map(({ band, cards }) => {
        const { ratio } = monthlyComparison({ ...base, band, cards })
        return [`${band}×${cards}`, ratio === null ? null : Number(ratio.toFixed(3))]
      }),
    )
    expect(actual).toEqual(REVIEWED)
  })

  it('不过线的是卡数轴，不是某一档：80G×2 / 80G×4 / 96G×4 都没有结论句', () => {
    const belowLine: ReadonlyArray<[SelfHostBand, PackageCards]> = [
      ['80G', 2],
      ['80G', 4],
      ['96G', 4],
    ]
    for (const [band, cards] of belowLine) {
      const { ratio, selfHost, packageCents } = monthlyComparison({ ...base, band, cards })
      expect(ratio, `${band}×${cards} 不该发结论句`).toBeNull()
      // 六项明细与两个合计永远在：它是这条条件唯一可核的凭据
      expect(selfHost.lines).toHaveLength(6)
      expect(selfHost.cashTotalCny).toBeGreaterThan(0)
      expect(packageCents).toBeGreaterThan(0)
    }
  })

  it('反向用例：读者把月租填到破线之下 ⇒ 句子消失，但不是渲染缺陷', () => {
    // 48G×4 的破线月租 ≈ ¥2,371（包月价 ¥20,592 反解），默认 ¥3,000 在其上。
    // 填 ¥1,000 时句子必须撤下，而六项明细与自建现金合计照旧 —— 读者用屏上的两个数自己能核。
    const four = { ...base, cards: 4 as const }
    expect(monthlyComparison(four).ratio).toBeCloseTo(1.131, 3)
    const below = monthlyComparison({ ...four, rentCnyPerCardMonth: 1_000 })
    expect(below.ratio).toBeNull()
    expect(below.selfHost.cashTotalCny).toBeGreaterThan(below.rentCnyPerCardMonth)
    expect(below.selfHost.lines.map((l) => l.key)).toEqual(['rent', 'labor', 'idle', 'driver', 'incident', 'coldStart'])
  })

  it('小卡的破线所需月租结构性不存在：租金填到 0 也有那句（人力一项已超包月价）', () => {
    // 这是规则的真实形状，不是 bug：24G/48G×1·×2 的自建现金里固定运维 ¥10,450 已高于
    // 包月价，所以发句判定在这些格子上与租金无关。守卫把它钉住，免得日后当成 bug 去「修」。
    expect(monthlyComparison({ ...base, rentCnyPerCardMonth: 0 }).ratio).toBeCloseTo(10_450 / 5_148, 6)
    expect(monthlyComparison({ ...base, band: '24G', rentCnyPerCardMonth: 0 }).ratio).not.toBeNull()
  })
})

describe('守卫：进入自建对照表的每一档都有已发布包价，且带来源等级', () => {
  it('SelfHostBand ⊂ 价目表档位集（tsc 之外再加一道：值真的查得到）', () => {
    for (const band of SELF_HOST_BANDS) {
      expect(PACKAGE_BAND_ORDER, `${band} 不在已发布档位里`).toContain(band)
      expect(reservedPackagePriceCents(band, 1, 'month'), `${band} 没有包月价`).toBeTypeOf('number')
      expect(RENT_BASIS[band], `${band} 没有来源等级`).toMatch(/^(sampled|magnitude)$/)
    }
  })

  it('80G-H 是「有价、无对照」的档：判删档，不许悄悄回到自建侧', () => {
    expect(PACKAGE_BAND_ORDER).toContain('80G-H') // 价照卖
    expect(SELF_HOST_BANDS).not.toContain('80G-H') // 自建侧没有点值
  })

  it('24G / 48G 是量级值，80G / 96G 是一手采样 —— 页面据此换不同的来源文案', () => {
    expect(RENT_BASIS['24G']).toBe('magnitude')
    expect(RENT_BASIS['48G']).toBe('magnitude')
    expect(RENT_BASIS['80G']).toBe('sampled')
    expect(RENT_BASIS['96G']).toBe('sampled')
  })

  it('取数口径的两个公共常量（基准月 / CFETS 汇率）不许各自漂', () => {
    expect(RENT_POINT_VALUE_PROVENANCE.baseMonth).toBe('2026-10')
    expect(RENT_POINT_VALUE_PROVENANCE.fxCnyPerUsd).toBe('6.7220')
  })
})
