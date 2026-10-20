import { readFileSync } from 'node:fs'
import { join } from 'node:path'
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
  // 96G 带的费率与 80G 同数：owner 裁定 2026-10-16 让 96 GB 卡单列一档而不改价
  // （后端 gh #220）。单列的理由是「不再借用 80G 那行」，不是「换个价」。
  '96G': 18,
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

  // 96G 漏进镜像是**静默**发生的：后端 2026-10-16 加了档，匿名侧（落地页 + /calculator，
  // 两处都读这张烘焙表）停在旧的顶档，而当时控制台的价目表走活端点、照常显示新档 ——
  // 于是「登录看得见、匿名看不见」，而 `pnpm vitest` 全绿（02 号票记「无测试会红」）。
  // 判据链第一位是线上合同，所以这条直接把合同里的 band key 集合与本表对齐：合同
  // 多一档、本表少一档 ⇒ 红。合同改措辞导致锚点丢失时**报错而不是放行**。
  //
  // 锚点 2026-10-20 改指：ADR-0052 退役了 `GET /deployments/reserved/packages`
  // 这条机器读面路由，band key 清单随之离开该路由的 `gpuType` 参数描述；合同里
  // 仍然对客声明这组带的地方是按量估算端点的 `gpuType` 描述（该端点已从控制台
  // 退役，但合同仍以它声明这组带；按量估算的基础，与本表同源）。锚点跟着合同走，
  // 合同再改就再报错。
  //
  // 2026-10-21：控制面的包价表随那条路由一起退场（ADR-0052 §账单面），本表成为
  // **唯一**的带 × 时长价目面 —— 锚点依然有效：带集合仍由合同的按量估算描述声明。
  it('mirrors every band key the wire publishes — a new backend band must land here', () => {
    const spec = readFileSync(join(import.meta.dirname, '../../openapi.yaml'), 'utf8')
    const declared = spec.match(/published capability band \(([^)]*)\)/)?.[1]
    if (!declared) {
      throw new Error(
        'openapi.yaml no longer states the published band keys near "published capability band (" — repoint this guard',
      )
    }
    // The list carries a trailing citation (", ADR-0036"); only the band keys
    // before it are the set.
    const wireBands = declared
      .split(',')[0]!
      .split('|')
      .map((b) => b.trim())
      .filter(Boolean)
      .sort()
    expect([...PACKAGE_BAND_ORDER].sort()).toEqual(wireBands)
  })
})
