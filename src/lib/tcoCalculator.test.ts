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

const WORKLOAD: PublicWorkload = { modelSizeB: 13, contextTokens: 8192, peakConcurrency: 8 }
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
    expect(byKey.labor?.cny).toBe(6_250)
    expect(byKey.driver?.cny).toBe(2_400)
    expect(byKey.incident?.cny).toBe(1_800)
    expect(byKey.coldStart?.cny).toBe(208)
    expect(byKey.idle?.cny).toBe(2_100)
    expect(byKey.idle?.derived).toBe(true)
    expect(est.cashTotalCny).toBe(3_000 + 6_250 + 2_400 + 1_800 + 208)
    expect(est.cashTotalCny).toBe(13_658)
    expect(est.opsCny).toBe(10_450)
    expect(est.opsSharePct).toBe(77)
  })

  it('设备的钱随填的数走，人的时间不随之动', () => {
    const dear = estimateSelfHostCost(10_000)
    const cheap = estimateSelfHostCost(1_000)
    expect(dear.machineMonthlyCny).toBe(10_000)
    expect(cheap.machineMonthlyCny).toBe(1_000)
    expect(dear.lines.find((l) => l.key === 'labor')?.cny).toBe(cheap.lines.find((l) => l.key === 'labor')?.cny)
    expect(cheap.opsSharePct).toBeGreaterThan(dear.opsSharePct as number)
  })

  it('读者修改运维 FTE 时，只重算人力与派生项', () => {
    const est = estimateSelfHostCost(3_000, { opsFte: 0.5 })
    const byKey = Object.fromEntries(est.lines.map((line) => [line.key, line]))
    expect(byKey.machine?.cny).toBe(3_000)
    expect(byKey.labor?.cny).toBe(12_500)
    expect(est.cashTotalCny).toBe(19_908)
  })

  it('比较倍数随读者修改的运维 FTE 变化', () => {
    const quarter = monthlyComparison(base, { opsFte: 0.25 })
    const half = monthlyComparison(base, { opsFte: 0.5 })
    expect(half.ratio).toBeGreaterThan(quarter.ratio as number)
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
    expect(byKey.labor?.cny).toBe(6_250)
    expect(byKey.driver?.cny).toBe(2_400)
    expect(byKey.incident?.cny).toBe(1_800)
  })

  it('冷启动按设备成本摊销（720 开机小时/月），分母写死不许漂', () => {
    expect(MACHINE_HOURS_PER_MONTH).toBe(720)
    const est = estimateSelfHostCost(1_000)
    const coldStart = est.lines.find((l) => l.key === 'coldStart')
    expect(coldStart?.cny).toBe(69)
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
    expect(estimateMigration('public-api').maxDays).toBeLessThan(estimateMigration('own-server').maxDays)
  })
})

describe('monthlyComparison — the one derived surface behind /calculator and the landing hook', () => {
  it('示例负载的对照：价格来自发布费率卡，自建侧是读者自己填的数', () => {
    const { selfHost, packageCents, ratio, tierCents, tierPrices, machineMonthlyCny } = monthlyComparison(base)
    expect(packageCents).toBe(publicPriceCents(WORKLOAD, 'month'))
    expect(tierCents).toBe(publicPriceCents(WORKLOAD, 'month'))
    expect(machineMonthlyCny).toBe(3_000)
    expect(selfHost.cashTotalCny).toBe(13_658)
    expect(selfHost.opsSharePct).toBe(77)
    expect(ratio).toBeCloseTo(13_658 / 4_867.21, 3)
    expect(tierPrices.map((p) => p.tier)).toEqual([...PUBLIC_TIER_ORDER])
  })

  it('对照窗口固定为「月」：读者自选包天时，包月价仍是分母', () => {
    const day = monthlyComparison({ ...base, tier: 'day' })
    expect(day.tierCents).toBe(publicPriceCents(WORKLOAD, 'day'))
    expect(day.tierCents).not.toBe(day.packageCents)
    expect(day.ratio).toBeCloseTo(13_658 / 4_867.21, 3)
    expect(day.tierPrices.map((p) => p.tier)).toEqual([...PUBLIC_TIER_ORDER])
  })

  it('读者改月成本 ⇒ 自建现金、倍数与运维占比一起动', () => {
    const edited = monthlyComparison({ ...base, selfHost: { machineMonthlyCny: 6_000 } })
    expect(edited.machineMonthlyCny).toBe(6_000)
    expect(edited.selfHost.cashTotalCny).toBe(6_000 + 10_450 + 417)
    expect(edited.ratio).toBeCloseTo((6_000 + 10_450 + 417) / 4_867.21, 6)
    expect(edited.selfHost.opsSharePct).toBeLessThan(77)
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

describe('守卫：逐格破线判定（读者填的月成本 → 倍数）', () => {
  const REVIEWED: Record<string, number | null> = {
    '1600': 2.499,
    '3000': 2.806,
    '3200': 2.85,
    '6000': 3.465,
    '6400': 3.553,
    '10000': 4.344,
    '12000': 4.784,
    '12100': 4.806,
    '20000': 6.542,
    '24200': 7.464,
    '40000': 10.936,
    '48400': 12.782,
  }

  it('每一格的倍数与复核表一致（今天每一格都在破线之上：读者的固定人力已经高于发布价）', () => {
    const actual = Object.fromEntries(
      Object.keys(REVIEWED).map((machine) => {
        const { ratio } = monthlyComparison({ ...base, selfHost: { machineMonthlyCny: Number(machine) } })
        return [machine, ratio === null ? null : Number(ratio.toFixed(3))]
      }),
    )
    expect(actual).toEqual(REVIEWED)
  })

  it('倍数句现在恒在：读者的固定人力一项就高过任何一档发布价（撤下分支今天够不着）', () => {
    const { ratio, selfHost, packageCents } = monthlyComparison({
      ...base,
      selfHost: { machineMonthlyCny: 0 },
    })
    expect(ratio).not.toBeNull()
    expect(packageCents).toBeGreaterThan(0)
    expect(selfHost.lines).toHaveLength(6)
    expect(selfHost.cashTotalCny).toBeGreaterThan(0)
  })

  it('六项明细与两个合计永远在屏上：它们是这条条件唯一可核的凭据', () => {
    const { selfHost } = monthlyComparison({ ...base, selfHost: { machineMonthlyCny: 1_000 } })
    expect(selfHost.lines.map((l) => l.key)).toEqual([
      'machine',
      'labor',
      'idle',
      'driver',
      'incident',
      'coldStart',
    ])
    expect(selfHost.cashTotalCny).toBeGreaterThan(selfHost.machineMonthlyCny as number)
  })

  it('月成本填到 0 时那句仍在：固定人力一项已经高于这个负载的发布价', () => {
    expect(monthlyComparison({ ...base, selfHost: { machineMonthlyCny: 0 } }).ratio).toBeCloseTo(10_450 / 4_867.21, 6)
    expect(
      monthlyComparison({ ...base, selfHost: { machineMonthlyCny: 0 } }).ratio,
    ).not.toBeNull()
  })
})

describe('守卫：自建侧只有读者填的一个数，发布价来自费率卡', () => {
  it('假设块里没有机器形态的常量（卡型 / 卡数 / 每卡月租一律不许回来）', () => {
    const machineish = Object.keys(CALC_ASSUMPTIONS).filter((k) => /card|rent|gpu|band|bandTier/i.test(k))
    expect(machineish, `假设块里又出现了机器形态：${machineish.join('、')}`).toEqual([])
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
