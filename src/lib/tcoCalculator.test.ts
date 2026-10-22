// 算账公开面的计算层守卫（docs/landing-calculator.md §2/§3，2026-10-21 公开面切流后）。
//
// 公开面现在只发布「声明的负载 → 发布价」：价格来自平台自己生成的费率卡
// （`@/lib/publicRateCard`），自建侧是**读者自己的机器**（他的卡型、卡数、月租）。
// 倍数句的有条件性、六个成本明细、来源等级都在这里钉死 —— 任何一口径改动都会在这里
// 变红，而不是等到某天有人截图说页面上印了一句 0.9 倍。
import { describe, expect, it } from 'vitest'
import { PUBLIC_TIER_ORDER, publicPriceCents, publicTierPrices, type PublicWorkload } from './publicRateCard'
import {
  CALC_ASSUMPTIONS,
  estimateMigration,
  estimateSelfHostCost,
  monthlyComparison,
  RENT_BASIS,
  RENT_POINT_VALUE_PROVENANCE,
  SELF_HOST_CARD_CLASSES,
  SELF_HOST_CARD_COUNTS,
  type CalculatorInput,
  type SelfHostCardClass,
  type SelfHostCards,
} from './tcoCalculator'

/** 示例账的负载 —— 落地页钩子与 /calculator 用的是同一个（7B · 32K · 8 并发）。 */
const WORKLOAD: PublicWorkload = { modelSizeB: 7, contextTokens: 32768, peakConcurrency: 8 }
const base: CalculatorInput = {
  stack: 'cloud-gpu',
  workload: WORKLOAD,
  selfHost: { cardClass: '48GB', cards: 1 },
  tier: 'month',
}

describe('estimateSelfHostCost — six verifiable lines, no double count', () => {
  it('24GB × 1: the six lines and the cash total add up', () => {
    const est = estimateSelfHostCost(1, CALC_ASSUMPTIONS.rentCnyPerCardMonth['24GB'])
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
    const four = estimateSelfHostCost(4, CALC_ASSUMPTIONS.rentCnyPerCardMonth['80GB'])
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
  it('示例负载的对照：价格来自发布费率卡，自建侧是读者自己的机器', () => {
    const { selfHost, packageCents, ratio, tierCents, tierPrices } = monthlyComparison(base)
    expect(packageCents).toBe(publicPriceCents(WORKLOAD, 'month'))
    expect(tierCents).toBe(publicPriceCents(WORKLOAD, 'month'))
    expect(selfHost.cashTotalCny).toBe(13_658) // 48GB × 1：租 3,000 + 人 6,250 + 驱动 2,400 + 故障 1,800 + 冷启 208
    expect(selfHost.opsSharePct).toBe(77)
    expect(ratio).toBeCloseTo(13_658 / 9_734.41, 3)
    expect(tierPrices.map((p) => p.tier)).toEqual([...PUBLIC_TIER_ORDER])
  })

  it('对照窗口固定为「月」：读者自选包天时，包月价仍是分母', () => {
    const day = monthlyComparison({ ...base, tier: 'day' })
    expect(day.tierCents).toBe(publicPriceCents(WORKLOAD, 'day'))
    expect(day.tierCents).not.toBe(day.packageCents)
    expect(day.ratio).toBeCloseTo(13_658 / 9_734.41, 3) // 分母没跟着选中的档走
    expect(day.tierPrices.map((p) => p.tier)).toEqual([...PUBLIC_TIER_ORDER])
  })

  it('读者改月租 ⇒ 自建现金、倍数与运维占比一起动', () => {
    const edited = monthlyComparison({ ...base, rentCnyPerCardMonth: 6_000 })
    expect(edited.rentCnyPerCardMonth).toBe(6_000)
    expect(edited.selfHost.cashTotalCny).toBe(6_000 + 10_450 + 417) // round(6000/720 × 50)
    expect(edited.ratio).toBeCloseTo(edited.selfHost.cashTotalCny / 9_734.41, 6)
    expect(edited.selfHost.opsSharePct).toBeLessThan(77) // 固定人力摊在更大的机器钱上
  })

  it('非法月租显式落回该档点值，不把 NaN 漏进倍数', () => {
    for (const rent of [Number.NaN, -5, Number.POSITIVE_INFINITY]) {
      expect(monthlyComparison({ ...base, rentCnyPerCardMonth: rent }).rentCnyPerCardMonth).toBe(3_000)
    }
    // 缺省也是点值：落地页钩子给的就是一套机器，不重述租金
    expect(monthlyComparison(base).rentCnyPerCardMonth).toBe(3_000)
  })

  it('装不下的负载没有发布价 ⇒ 没有倍数（页面退回「按需报价」，不猜数）', () => {
    const huge: PublicWorkload = { modelSizeB: 200, contextTokens: 262_144, peakConcurrency: 64 }
    const { tierCents, packageCents, tierPrices, ratio } = monthlyComparison({ ...base, workload: huge })
    expect(tierCents).toBeUndefined()
    expect(packageCents).toBeUndefined()
    expect(tierPrices).toEqual([])
    expect(ratio).toBeNull()
  })
})

// 守卫（docs/landing-calculator.md §2.1/§3）：倍数句只在自建现金 ≥ 同一负载的包月发布价
// 时发出。这张表把「哪些格子有那句、那句话是几倍」钉死 —— 点值、发布价或任何一条自建
// 口径改动都会在这里变红，而不是等到某天有人截图说页面上印了一句 0.9 倍。
describe('守卫：逐格破线判定（现金比矩阵）', () => {
  const REVIEWED: Record<string, number | null> = {
    '24GB×1': 1.249,
    '24GB×2': 1.425,
    '24GB×4': 1.777,
    '48GB×1': 1.403,
    '48GB×2': 1.733,
    '48GB×4': 2.392,
    '80GB×1': 2.172,
    '80GB×2': 3.271,
    '80GB×4': 5.468,
    '96GB×1': 2.403,
    '96GB×2': 3.732,
    '96GB×4': 6.391,
  }

  it('每一格的倍数与复核表一致（null = 破线，页面上没有那句）', () => {
    const actual = Object.fromEntries(
      SELF_HOST_CARD_CLASSES.flatMap((cardClass) =>
        SELF_HOST_CARD_COUNTS.map((cards) => ({ cardClass, cards })),
      ).map(({ cardClass, cards }) => {
        const { ratio } = monthlyComparison({ ...base, selfHost: { cardClass, cards } })
        return [`${cardClass}×${cards}`, ratio === null ? null : Number(ratio.toFixed(3))]
      }),
    )
    expect(actual).toEqual(REVIEWED)
  })

  it('破线时句子撤下，但六项明细与两个合计永远在：它是这条条件唯一可核的凭据', () => {
    // 更重的负载 → 我们的发布价更高，自建那一侧反而可能更便宜 ⇒ 倍数句必须撤下。
    const heavy: PublicWorkload = { modelSizeB: 70, contextTokens: 32768, peakConcurrency: 8 }
    const { ratio, selfHost, packageCents } = monthlyComparison({
      ...base,
      workload: heavy,
      selfHost: { cardClass: '24GB', cards: 1 },
    })
    expect(ratio).toBeNull()
    expect(selfHost.lines).toHaveLength(6)
    expect(selfHost.cashTotalCny).toBeGreaterThan(0)
    expect(packageCents).toBeGreaterThan(0)
  })

  it('反向用例：读者把月租填到破线之下 ⇒ 句子消失，但不是渲染缺陷', () => {
    // 30B 负载的包月发布价 19,468.81 落在两个自建现金之间：48GB×4 按默认月租是
    // 23,283（有那句），把月租填到 ¥1,000 就是 14,728（句子必须撤下）。六项明细与
    // 自建现金合计照旧 —— 读者用屏上的两个数自己能核。
    const heavy: PublicWorkload = { modelSizeB: 30, contextTokens: 32768, peakConcurrency: 8 }
    const four = {
      ...base,
      workload: heavy,
      selfHost: { cardClass: '48GB' as SelfHostCardClass, cards: 4 as SelfHostCards },
    }
    expect(monthlyComparison(four).ratio).toBeCloseTo(23_283 / 19_468.81, 3)
    const below = monthlyComparison({ ...four, rentCnyPerCardMonth: 1_000 })
    expect(below.ratio).toBeNull()
    expect(below.selfHost.cashTotalCny).toBeGreaterThan(below.rentCnyPerCardMonth)
    expect(below.selfHost.lines.map((l) => l.key)).toEqual(['rent', 'labor', 'idle', 'driver', 'incident', 'coldStart'])
  })

  it('租金填到 0 时那句仍在：固定人力一项已经高于这个负载的发布价', () => {
    // 这是规则的真实形状，不是 bug：自建现金里固定的运维 ¥10,450 已经高于这个负载的
    // 包月发布价，所以发句判定在这个格子上与租金无关。守卫把它钉住，免得日后当成 bug 去「修」。
    expect(monthlyComparison({ ...base, rentCnyPerCardMonth: 0 }).ratio).toBeCloseTo(10_450 / 9_734.41, 6)
    expect(
      monthlyComparison({
        ...base,
        selfHost: { cardClass: '24GB', cards: 1 },
        rentCnyPerCardMonth: 0,
      }).ratio,
    ).not.toBeNull()
  })
})

describe('守卫：自建对照表的每一档都有来源等级，且发布价来自费率卡', () => {
  it('每个卡型都有月租点值与来源等级（类型之外再加一道：值真的查得到）', () => {
    for (const cardClass of SELF_HOST_CARD_CLASSES) {
      expect(CALC_ASSUMPTIONS.rentCnyPerCardMonth[cardClass], `${cardClass} 没有月租点值`).toBeTypeOf('number')
      expect(RENT_BASIS[cardClass], `${cardClass} 没有来源等级`).toMatch(/^(sampled|magnitude)$/)
    }
  })

  it('24GB / 48GB 是量级值，80GB / 96GB 是一手采样 —— 页面据此换不同的来源文案', () => {
    expect(RENT_BASIS['24GB']).toBe('magnitude')
    expect(RENT_BASIS['48GB']).toBe('magnitude')
    expect(RENT_BASIS['80GB']).toBe('sampled')
    expect(RENT_BASIS['96GB']).toBe('sampled')
  })

  it('取数口径的两个公共常量（基准月 / CFETS 汇率）不许各自漂', () => {
    expect(RENT_POINT_VALUE_PROVENANCE.baseMonth).toBe('2026-10')
    expect(RENT_POINT_VALUE_PROVENANCE.fxCnyPerUsd).toBe('6.7220')
  })

  it('示例负载在四个时长窗上都有发布价（四档并列是页面的比较面）', () => {
    expect(publicTierPrices(WORKLOAD).map((p) => p.tier)).toEqual([...PUBLIC_TIER_ORDER])
    for (const p of publicTierPrices(WORKLOAD)) {
      expect(p.cents, `${p.tier} 没有发布价`).toBeTypeOf('number')
      expect(p.cents).toBeGreaterThan(0)
    }
  })
})
