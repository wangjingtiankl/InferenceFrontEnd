// 算账公开面的计算层守卫（docs/landing-calculator.md §2/§3，2026-10-21 公开面切流后；
// 2026-10-24 自建侧机器形态退役后重写）。
//
// 公开面只发布「声明的负载 → 发布价」：价格来自平台自己生成的费率卡
// （`@/lib/publicRateCard`），自建侧是**读者自己那套每月要花多少钱**（一个数）。
// 倍数句的有条件性、六个成本明细都在这里钉死 —— 任何一口径改动都会在这里变红，
// 而不是等到某天有人截图说页面上印了一句 0.9 倍。
//
// ⚠ 自建侧**不再有机器形态**（2026-10-24 裁定）：没有卡型、没有卡数、没有每卡月租、
// 没有挂牌点值。读者填自己的数，我们不替他取数 —— 于是公开面不出现任何机器词汇，
// 破线判定也只绑读者填的那个数。
import { describe, expect, it } from 'vitest'
import { PUBLIC_TIER_ORDER, publicPriceCents, publicTierPrices, type PublicWorkload } from './publicRateCard'
import {
  CALC_ASSUMPTIONS,
  estimateMigration,
  estimateSelfHostCost,
  MACHINE_HOURS_PER_MONTH,
  monthlyComparison,
  type CalculatorInput,
} from './tcoCalculator'

/** 示例账的负载 —— 落地页钩子与 /calculator 用的是同一个（7B · 32K · 8 并发）。 */
const WORKLOAD: PublicWorkload = { modelSizeB: 7, contextTokens: 32768, peakConcurrency: 8 }
/** 示例账的自建侧：读者自己那套每月 3,000（落地页钩子里的那个数）。 */
const base: CalculatorInput = {
  stack: 'cloud-self',
  workload: WORKLOAD,
  selfHost: { machineMonthlyCny: 3000 },
  tier: 'month',
}

describe('estimateSelfHostCost — 六项明细可复算，不重复计入', () => {
  it('设备成本 3,000：六项明细与现金合计对得上', () => {
    const est = estimateSelfHostCost(3_000)
    const byKey = Object.fromEntries(est.lines.map((l) => [l.key, l]))
    expect(byKey.machine?.cny).toBe(3_000)
    expect(byKey.labor?.cny).toBe(6_250) // 0.25 × ¥25,000
    expect(byKey.driver?.cny).toBe(2_400) // 2 人日 × ¥1,200
    expect(byKey.incident?.cny).toBe(1_800) // 1.5 人日 × ¥1,200
    expect(byKey.coldStart?.cny).toBe(208) // 50 h/月 × (3,000/720)
    expect(byKey.idle?.cny).toBe(2_100) // 70% × 设备月成本
    // 闲置浪费是设备月成本的拆解，不重复计入
    expect(byKey.idle?.derived).toBe(true)
    expect(est.cashTotalCny).toBe(3_000 + 6_250 + 2_400 + 1_800 + 208)
    expect(est.cashTotalCny).toBe(13_658) // 闲置未重复计入（2,100 不在合计里）
    expect(est.opsCny).toBe(10_450)
    expect(est.opsSharePct).toBe(77)
  })

  it('设备的钱随填的数走，人的时间不随之动', () => {
    const dear = estimateSelfHostCost(10_000)
    const cheap = estimateSelfHostCost(1_000)
    expect(dear.machineMonthlyCny).toBe(10_000)
    expect(cheap.machineMonthlyCny).toBe(1_000)
    expect(dear.lines.find((l) => l.key === 'labor')?.cny).toBe(cheap.lines.find((l) => l.key === 'labor')?.cny)
    // 运维占比随设备成本单调下降：它摊在越来越大的那笔钱上
    expect(cheap.opsSharePct).toBeGreaterThan(dear.opsSharePct as number)
  })

  it('还没填（null）：没有合计也没有占比，但人的时间那三项照旧有值', () => {
    const est = estimateSelfHostCost(null)
    expect(est.cashTotalCny).toBeNull()
    expect(est.opsSharePct).toBeNull()
    expect(est.idleCny).toBeNull()
    expect(est.machineMonthlyCny).toBeNull()
    const byKey = Object.fromEntries(est.lines.map((l) => [l.key, l]))
    expect(byKey.machine?.cny).toBeNull()
    expect(byKey.idle?.cny).toBeNull()
    expect(byKey.coldStart?.cny).toBeNull()
    // 运维三项与填不填无关 —— 它们是读者自己那侧固定的人力投入
    expect(byKey.labor?.cny).toBe(6_250)
    expect(byKey.driver?.cny).toBe(2_400)
    expect(byKey.incident?.cny).toBe(1_800)
  })

  it('冷启动按设备成本摊销（720 开机小时/月），分母写死不许漂', () => {
    expect(MACHINE_HOURS_PER_MONTH).toBe(720)
    const est = estimateSelfHostCost(1_000)
    const coldStart = est.lines.find((l) => l.key === 'coldStart')
    expect(coldStart?.cny).toBe(69) // round(1,000/720 × 50 h)
    expect(est.cashTotalCny).toBe(1_000 + 6_250 + 2_400 + 1_800 + 69)
  })
})

describe('estimateMigration — heuristic legs by current stack', () => {
  it('totals the legs it returns', () => {
    for (const stack of ['public-api', 'cloud-self', 'own-server', 'none'] as const) {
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
  it('示例负载的对照：价格来自发布费率卡，自建侧是读者自己填的数', () => {
    const { selfHost, packageCents, ratio, tierCents, tierPrices, machineMonthlyCny } = monthlyComparison(base)
    expect(packageCents).toBe(publicPriceCents(WORKLOAD, 'month'))
    expect(tierCents).toBe(publicPriceCents(WORKLOAD, 'month'))
    expect(machineMonthlyCny).toBe(3_000)
    expect(selfHost.cashTotalCny).toBe(13_658) // 3,000 + 人 6,250 + 驱动 2,400 + 故障 1,800 + 冷启 208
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

  it('读者改月成本 ⇒ 自建现金、倍数与运维占比一起动', () => {
    const edited = monthlyComparison({ ...base, selfHost: { machineMonthlyCny: 6_000 } })
    expect(edited.machineMonthlyCny).toBe(6_000)
    expect(edited.selfHost.cashTotalCny).toBe(6_000 + 10_450 + 417) // round(6000/720 × 50)
    expect(edited.ratio).toBeCloseTo((6_000 + 10_450 + 417) / 9_734.41, 6)
    expect(edited.selfHost.opsSharePct).toBeLessThan(77) // 固定人力摊在更大的设备成本上
  })

  it('还没填 ⇒ 没有自建现金，就没有倍数（页面退回「—」，不是 ¥0）', () => {
    const empty = monthlyComparison({ ...base, selfHost: { machineMonthlyCny: null } })
    expect(empty.machineMonthlyCny).toBeNull()
    expect(empty.selfHost.cashTotalCny).toBeNull()
    expect(empty.selfHost.opsSharePct).toBeNull()
    expect(empty.ratio).toBeNull()
  })

  it('非法输入显式落回「还没填」，不把 NaN 漏进倍数', () => {
    for (const machine of [Number.NaN, -5, Number.POSITIVE_INFINITY]) {
      const out = monthlyComparison({ ...base, selfHost: { machineMonthlyCny: machine } })
      expect(out.machineMonthlyCny).toBeNull()
      expect(out.selfHost.cashTotalCny).toBeNull()
      expect(out.ratio).toBeNull()
    }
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
// 时发出。这张表把「哪些格子有那句、那句话是几倍」钉死 —— 发布价或任何一条自建口径改动
// 都会在这里变红，而不是等到某天有人截图说页面上印了一句 0.9 倍。
describe('守卫：逐格破线判定（读者填的月成本 → 倍数）', () => {
  // 复核表：每个数都是读者自己填的月成本（不是我们的档位 —— 档位 2026-10-24 起不进公开面）。
  const REVIEWED: Record<string, number | null> = {
    '1600': 1.249,
    '3000': 1.403,
    '3200': 1.425,
    '6000': 1.733,
    '6400': 1.777,
    '10000': 2.172,
    '12000': 2.392,
    '12100': 2.403,
    '20000': 3.271,
    '24200': 3.732,
    '40000': 5.468,
    '48400': 6.391,
  }

  it('每一格的倍数与复核表一致（null = 破线，页面上没有那句）', () => {
    const actual = Object.fromEntries(
      Object.keys(REVIEWED).map((machine) => {
        const { ratio } = monthlyComparison({ ...base, selfHost: { machineMonthlyCny: Number(machine) } })
        return [machine, ratio === null ? null : Number(ratio.toFixed(3))]
      }),
    )
    expect(actual).toEqual(REVIEWED)
  })

  it('破线时句子撤下，但六项明细与两个合计永远在：它是这条条件唯一可核的凭据', () => {
    // 更重的负载 → 我们的发布价更高，自建那一侧反而可能更便宜 ⇒ 倍数句必须撤下。
    // 40B 是公开面的上限（ADR-0069：平台只卖 ≤40B 的模型），它仍有发布价 ——
    // 超出上限的负载连价都没有，那是「装不下」，不是破线。
    const heavy: PublicWorkload = { modelSizeB: 40, contextTokens: 32768, peakConcurrency: 8 }
    const { ratio, selfHost, packageCents } = monthlyComparison({
      ...base,
      workload: heavy,
      selfHost: { machineMonthlyCny: 1_000 },
    })
    expect(ratio).toBeNull()
    expect(selfHost.lines).toHaveLength(6)
    expect(selfHost.cashTotalCny).toBeGreaterThan(0)
    expect(packageCents).toBeGreaterThan(0)
  })

  it('反向用例：读者把月成本填到破线之下 ⇒ 句子消失，但不是渲染缺陷', () => {
    // 30B 负载的包月发布价 19,468.81 落在两个自建现金之间：填 12,000 是 23,283
    // （有那句），填 1,000 就是 11,519（句子必须撤下）。六项明细与自建现金合计照旧 ——
    // 读者用屏上的两个数自己能核。
    const heavy: PublicWorkload = { modelSizeB: 30, contextTokens: 32768, peakConcurrency: 8 }
    const above = monthlyComparison({ ...base, workload: heavy, selfHost: { machineMonthlyCny: 12_000 } })
    expect(above.ratio).toBeCloseTo(23_283 / 19_468.81, 3)
    const below = monthlyComparison({ ...base, workload: heavy, selfHost: { machineMonthlyCny: 1_000 } })
    expect(below.ratio).toBeNull()
    expect(below.selfHost.cashTotalCny).toBeGreaterThan(below.machineMonthlyCny as number)
    expect(below.selfHost.lines.map((l) => l.key)).toEqual([
      'machine',
      'labor',
      'idle',
      'driver',
      'incident',
      'coldStart',
    ])
  })

  it('月成本填到 0 时那句仍在：固定人力一项已经高于这个负载的发布价', () => {
    // 这是规则的真实形状，不是 bug：自建现金里固定的运维 ¥10,450 已经高于这个负载的
    // 包月发布价，所以发句判定在这个格子上与设备成本无关。守卫把它钉住，免得日后当成 bug 去「修」。
    expect(monthlyComparison({ ...base, selfHost: { machineMonthlyCny: 0 } }).ratio).toBeCloseTo(10_450 / 9_734.41, 6)
    expect(
      monthlyComparison({ ...base, selfHost: { machineMonthlyCny: 0 } }).ratio,
    ).not.toBeNull()
  })
})

describe('守卫：自建侧只有读者填的一个数，发布价来自费率卡', () => {
  it('假设块里没有机器形态的常量（卡型 / 卡数 / 每卡月租一律不许回来）', () => {
    const machineish = Object.keys(CALC_ASSUMPTIONS).filter((k) => /card|rent|gpu|band|bandTier/i.test(k))
    expect(machineish, `假设块里又出现了机器形态：${machineish.join('、')}`).toEqual([])
    // 剩下的口径都是「读者自己那侧」的行业口径，与机器形态无关
    expect(Object.keys(CALC_ASSUMPTIONS).sort()).toEqual([
      'coldStartMinutes',
      'coldStartsPerDay',
      'driverMaintenanceManDays',
      'idleShareOfMachineCost',
      'incidentManDays',
      'loadedEngineerMonthlyCny',
      'manDayCny',
      'opsFte',
    ])
  })

  it('示例负载在四个时长窗上都有发布价（四档并列是页面的比较面）', () => {
    expect(publicTierPrices(WORKLOAD).map((p) => p.tier)).toEqual([...PUBLIC_TIER_ORDER])
    for (const p of publicTierPrices(WORKLOAD)) {
      expect(p.cents, `${p.tier} 没有发布价`).toBeTypeOf('number')
      expect(p.cents).toBeGreaterThan(0)
    }
  })
})
