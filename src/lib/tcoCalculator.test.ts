import { describe, expect, it } from 'vitest'
import { reservedPackagePriceCents } from './reservedPackages'
import {
  CALC_ASSUMPTIONS,
  estimateMigration,
  estimateSelfHostCost,
  monthlyComparison,
  recommendCapacity,
  RESIDENT_HOURS_TIER_CUTOFFS,
  type CalculatorInput,
} from './tcoCalculator'

const base: CalculatorInput = {
  stack: 'cloud-gpu',
  paramsBand: '7-13B',
  dailyTokens: 2_000_000,
  peakConcurrency: 8,
}

describe('recommendCapacity — params drive the band, concurrency the cards', () => {
  it('7–13B @ 8 streams lands on 48G × 1 (the §3a package that prices at ¥237.60/day)', () => {
    const rec = recommendCapacity(base)
    expect(rec.kind).toBe('package')
    expect(rec.band).toBe('48G')
    expect(rec.cards).toBe(1)
    // 2e6 tokens/day ÷ (500 tok/s × 3600 s) = 1.11 h/day → 包天
    expect(rec.tier).toBe('day')
    expect(rec.residentHoursPerDay).toBeCloseTo(1.111, 3)
    expect(rec.packagePriceCents).toBe(23_760)
  })

  it('concurrency past the per-card stream budget escalates the card count', () => {
    expect(recommendCapacity({ ...base, peakConcurrency: 9 }).cards).toBe(2)
    // 4 卡要配上足够的量，否则先被判成「用不满端点」走评估面（见下一组用例）
    expect(recommendCapacity({ ...base, peakConcurrency: 17, dailyTokens: 20_000_000 }).cards).toBe(4)
  })

  it('bigger models widen the band before the stream budget binds', () => {
    expect(recommendCapacity({ ...base, paramsBand: '13-30B' }).band).toBe('80G')
    expect(recommendCapacity({ ...base, paramsBand: '30-70B' }).cards).toBe(2)
    expect(recommendCapacity({ ...base, paramsBand: '70B+', dailyTokens: 40_000_000 }).cards).toBe(4)
  })

  it('walks the duration tiers as resident hours/day grow (monotone, all four reachable)', () => {
    const tierAt = (tokens: number) => recommendCapacity({ ...base, dailyTokens: tokens }).tier
    expect(tierAt(1_000_000)).toBe('day')
    expect(tierAt(6_000_000)).toBe('week')
    expect(tierAt(20_000_000)).toBe('month')
    expect(tierAt(60_000_000)).toBe('quarter')
    // 阈值是「上取」：低于 cutoff 走短档，正好落在 cutoff 就走长档
    const tokensAt = (hours: number) => hours * CALC_ASSUMPTIONS.tokensPerSecPerCard * 3600
    const cutoff = RESIDENT_HOURS_TIER_CUTOFFS.week
    expect(recommendCapacity({ ...base, dailyTokens: tokensAt(cutoff - 0.01) }).tier).toBe('week')
    expect(recommendCapacity({ ...base, dailyTokens: tokensAt(cutoff) }).tier).toBe('month')
  })

  it('sends a volume too small to fill an endpoint to the evaluation face, not a package', () => {
    const rec = recommendCapacity({ ...base, dailyTokens: 500 })
    expect(rec.kind).toBe('eval-face')
    expect(rec.packagePriceCents).toBeUndefined()
  })

  it('refuses to invent a package past the self-serve card counts', () => {
    expect(recommendCapacity({ ...base, peakConcurrency: 33 }).kind).toBe('sales')
  })

  it('treats non-finite / negative volume as zero rather than NaN', () => {
    const rec = recommendCapacity({ ...base, dailyTokens: Number.NaN, peakConcurrency: -5 })
    expect(rec.kind).toBe('eval-face')
    expect(Number.isFinite(rec.residentHoursPerDay)).toBe(true)
    expect(rec.cards).toBeUndefined()
  })
})

describe('estimateSelfHostCost — six verifiable lines, no double count', () => {
  it('24G × 1: the six lines and the cash total add up', () => {
    const est = estimateSelfHostCost('24G', 1)
    const byKey = Object.fromEntries(est.lines.map((l) => [l.key, l]))
    expect(byKey.rent?.cny).toBe(1_800)
    expect(byKey.labor?.cny).toBe(6_250) // 0.25 × ¥25,000
    expect(byKey.driver?.cny).toBe(2_400) // 2 人日 × ¥1,200
    expect(byKey.incident?.cny).toBe(1_800) // 1.5 人日 × ¥1,200
    expect(byKey.coldStart?.cny).toBe(125) // 50 h/月 × (1,800/720)
    expect(byKey.idle?.cny).toBe(1_260) // 70% × rent
    // 闲置浪费是 GPU 月租的拆解，不重复计入
    expect(byKey.idle?.derived).toBe(true)
    expect(est.cashTotalCny).toBe(1_800 + 6_250 + 2_400 + 1_800 + 125)
    expect(est.cashTotalCny).toBe(12_375) // 闲置未重复计入（1260 不在合计里）
  })

  it('scales with cards and band', () => {
    const four = estimateSelfHostCost('80G', 4)
    expect(four.rentCny).toBe(11_000 * 4)
    expect(four.lines.find((l) => l.key === 'labor')?.cny).toBe(6_250) // 人力不随卡数变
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
  // 这组数同时是落地页算账钩子的示例输入（pricing.tsx:HOOK_EXAMPLE）与计算器页的默认值。
  // 假设块一旦被改成落不出包档，钩子行会整行消失、倍数声称会失效 —— 这里钉住它。
  it('the example input still lands on a buyable package with a multiple to show', () => {
    const { rec, selfHost, packageCents, ratio } = monthlyComparison(base)
    expect(rec.kind).toBe('package')
    expect([rec.band, rec.cards, rec.tier]).toEqual(['48G', 1, 'day'])
    expect(selfHost).not.toBeNull()
    expect(packageCents).toBeDefined()
    expect(ratio).not.toBeNull()
    // 「自集约 N 倍」是对客声称，倍数 ≤ 1 即文案失真
    expect(ratio!).toBeGreaterThan(1)
  })

  it('compares against the MONTH price even when the suggestion is a shorter pack', () => {
    const { rec, selfHost, packageCents, ratio } = monthlyComparison(base)
    expect(rec.tier).toBe('day') // 建议买包天（用不满长档）
    // 但对照窗口固定为「同一个月」：分母是包月全含价，不是建议档价
    expect(packageCents).toBe(reservedPackagePriceCents('48G', 1, 'month'))
    expect(packageCents).not.toBe(rec.packagePriceCents)
    expect(selfHost!.cashTotalCny).toBe(estimateSelfHostCost('48G', 1).cashTotalCny)
    expect(ratio!).toBeCloseTo(selfHost!.cashTotalCny / (packageCents! / 100), 6)
  })

  it('yields no comparison when no capacity comes out, so the UI hides the claim', () => {
    const evalFace = monthlyComparison({ ...base, dailyTokens: 500_000 })
    expect(evalFace.rec.kind).toBe('eval-face')
    expect(evalFace.selfHost).toBeNull()
    expect(evalFace.packageCents).toBeUndefined()
    expect(evalFace.ratio).toBeNull()

    const sales = monthlyComparison({ ...base, paramsBand: '70B+', peakConcurrency: 40 })
    expect(sales.rec.kind).toBe('sales')
    expect(sales.selfHost).toBeNull()
    expect(sales.ratio).toBeNull()
  })

  it('treats non-finite input as zero without leaking NaN into the multiple', () => {
    const bad = monthlyComparison({ ...base, dailyTokens: Number.NaN, peakConcurrency: Number.NaN })
    expect(bad.rec.kind).toBe('eval-face')
    expect(bad.ratio).toBeNull()
  })
})
