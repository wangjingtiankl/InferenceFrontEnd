// 专属端点包价表 — ADR-0041 Track B（ADR-0046 后唯一对客价格面）。
//
// 唯一来源：后端 `GET /api/deployments/reserved/packages`（`reservedEndpointPriceCents`，
// `src/modules/deployment-lifecycle/service.ts`）—— 档位价 = source card-hour 成本 ×
// 窗口 × 档位乘数（1.8 / 1.4 / 1.3 / 1.15，长档摊薄冷启动、上架与存储），全含价。
// 本表是那个端点的**静态镜像**：落地页计算器是公开面（未登录），调不到控制面端点
// （两端点都挂 `requireUser`），所以把已发布价烘焙进来。
//
// 纪律（docs/product.md §2 scope note + api-contract.md §8.1）：
// · 只有包价。**内部卡时费率与 source 成本绝不出现于此** —— 落地页比价表/计算器唯一可
//   展示的价格单位是"时长档全含价"；
// · 窗口秒数与档位乘数也不在此文件（价 ÷ 窗口 ÷ 乘数会反推出 source 成本）；
//   复核公式在 `reservedPackages.test.ts`（测试不入 bundle）。
// · 表值变更 = 后端定价变更，必须同步重算（`pnpm vitest run src/lib/reservedPackages.test.ts`）。
//
// 与既有文案的一致性锚点：24G 包天 = ¥81.22，落地页 `landing.pricing.tierPrice.day`
// 显示的「¥81 起」即此值的取整。

export type ReservedTier = 'day' | 'week' | 'month' | 'quarter'
export type PackageBand = '24G' | '48G' | '80G' | '80G-H'
export type PackageCards = 1 | 2 | 4

export const RESERVED_TIER_ORDER: readonly ReservedTier[] = ['day', 'week', 'month', 'quarter']
export const PACKAGE_BAND_ORDER: readonly PackageBand[] = ['24G', '48G', '80G', '80G-H']
/** 计算器支持的卡数档——包价按卡数精确（非 单价 × 卡数，两者差在进位）。 */
export const PACKAGE_CARD_COUNTS: readonly PackageCards[] = [1, 2, 4]

/**
 * 已发布包价，CNY 分。四档 GPU 能力带 × 四时长档 × 卡数 {1,2,4}。
 * 数字由后端 `reservedEndpointPriceCents` 公式算出（见测试）。
 */
const PRICE_CENTS: Readonly<Record<PackageBand, Readonly<Record<ReservedTier, Readonly<Record<PackageCards, number>>>>>> = {
  '24G': {
    day: { 1: 8_122, 2: 16_244, 4: 32_487 },
    week: { 1: 44_218, 2: 88_436, 4: 176_871 },
    month: { 1: 175_968, 2: 351_936, 4: 703_872 },
    quarter: { 1: 466_992, 2: 933_984, 4: 1_867_968 },
  },
  '48G': {
    day: { 1: 17_108, 2: 34_215, 4: 68_429 },
    week: { 1: 93_140, 2: 186_279, 4: 372_557 },
    month: { 1: 370_657, 2: 741_313, 4: 1_482_625 },
    quarter: { 1: 983_664, 2: 1_967_328, 4: 3_934_656 },
  },
  '80G': {
    day: { 1: 56_160, 2: 112_320, 4: 224_640 },
    week: { 1: 305_760, 2: 611_520, 4: 1_223_040 },
    month: { 1: 1_216_800, 2: 2_433_600, 4: 4_867_200 },
    quarter: { 1: 3_229_200, 2: 6_458_400, 4: 12_916_800 },
  },
  '80G-H': {
    day: { 1: 102_644, 2: 205_287, 4: 410_573 },
    week: { 1: 558_836, 2: 1_117_671, 4: 2_235_341 },
    month: { 1: 2_223_936, 2: 4_447_872, 4: 8_895_744 },
    quarter: { 1: 5_901_984, 2: 11_803_968, 4: 23_607_936 },
  },
}

/** 一个 (band, cards, tier) 的全含包价，CNY 分；卡数不在 {1,2,4} 时为 undefined。 */
export function reservedPackagePriceCents(
  band: PackageBand,
  cards: number,
  tier: ReservedTier,
): number | undefined {
  if (cards !== 1 && cards !== 2 && cards !== 4) return undefined
  return PRICE_CENTS[band][tier][cards]
}
// 逐日买包天档、买满 30 天的成本 = 30 × 包天价（包价按档精确，无进位漂移），
// 计算器用它展示长档的摊薄差额 —— 直接内联在调用处，不另立函数。
