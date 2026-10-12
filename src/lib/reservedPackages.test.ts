import { describe, expect, it } from 'vitest'
import {
  PACKAGE_CARD_COUNTS,
  PACKAGE_BAND_ORDER,
  RESERVED_TIER_ORDER,
  reservedPackagePriceCents,
  type PackageBand,
  type PackageCards,
  type ReservedTier,
} from './reservedPackages'

/**
 * 复核「静态镜像 == 后端算式」。这里的内部卡时费率与档位乘数**只存在于测试**：
 * 它们是对客不可见的 operator-only 口径（docs/product.md §O1），测试不入 bundle，
 * 所以可以持有；`src/lib/reservedPackages.ts` 本身不得出现它们（价 ÷ 窗口 ÷ 乘数
 * 会反推出内部卡时费率）。
 *
 * 对齐后端的 `reservedEndpointPriceCents`（deployment-lifecycle/service.ts）：
 * cents = ceil(pricePerGpuSecond × cards × seconds × multiplier × 100) ——
 * GH #200（2026-10-12）后基准是档卡时费率，不再是 source 成本。
 */
const RATE_CNY_PER_CARD_HOUR: Record<PackageBand, number> = {
  '24G': 2.6,
  '48G': 5.5,
  '80G': 18,
  '80G-H': 33,
}
const TIER_SECONDS: Record<ReservedTier, number> = {
  day: 86_400,
  week: 604_800,
  month: 2_592_000,
  quarter: 7_776_000,
}
const TIER_MULTIPLIER: Record<ReservedTier, number> = {
  day: 1.8,
  week: 1.4,
  month: 1.3,
  quarter: 1.15,
}

function backendPriceCents(band: PackageBand, cards: PackageCards, tier: ReservedTier): number {
  const perSecond = RATE_CNY_PER_CARD_HOUR[band] / 3600
  return Math.ceil(perSecond * cards * TIER_SECONDS[tier] * TIER_MULTIPLIER[tier] * 100)
}

describe('reservedPackages — published tier price table', () => {
  it('every baked price equals the backend formula (table is the endpoint mirror)', () => {
    for (const band of PACKAGE_BAND_ORDER) {
      for (const tier of RESERVED_TIER_ORDER) {
        for (const cards of PACKAGE_CARD_COUNTS) {
          expect(
            reservedPackagePriceCents(band, cards, tier),
            `${band}/${tier}/${cards}`,
          ).toBe(backendPriceCents(band, cards, tier))
        }
      }
    }
  })

  // 验收锚点（GH #189 done-when；GH #200 基准改档卡时费率后重钉）：
  // worked example 复现 §3a 的 Track B 档位价。
  it('reproduces the §3a worked example: 24G · 1 card · month = ¥2,433.61', () => {
    expect(reservedPackagePriceCents('24G', 1, 'month')).toBe(243_361)
    // 与落地页既有「¥112 起」口径同源（24G 包天）
    expect(reservedPackagePriceCents('24G', 1, 'day')).toBe(11_232)
  })

  it('rejects unsupported card counts instead of guessing', () => {
    expect(reservedPackagePriceCents('24G', 3, 'day')).toBeUndefined()
    expect(reservedPackagePriceCents('24G', 0, 'day')).toBeUndefined()
  })

  it('is monotone in window length at a fixed capacity', () => {
    const prices = RESERVED_TIER_ORDER.map((t) => reservedPackagePriceCents('48G', 2, t) as number)
    for (let i = 1; i < prices.length; i += 1) {
      expect(prices[i] as number).toBeGreaterThan(prices[i - 1] as number)
    }
  })
})
