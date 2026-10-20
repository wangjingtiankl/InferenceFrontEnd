// 专属端点包价表 — 公开面（落地页 / 计算器）的静态价目。
//
// 来源：后端 `reservedEndpointPriceCents` 公式（`src/modules/deployment-lifecycle/service.ts`）
// 算出的已发布价 —— 档位价 = 档卡时费率（pricePerGpuSecond，GH #200 后不再是 source
// 成本）× 窗口 × 档位乘数（1.8 / 1.4 / 1.3 / 1.15，长档摊薄冷启动、上架与存储），全含价。
//
// **控制面的包价发布面已于 2026-10-21 退役**（ADR-0052 §账单面）：带是机器
// （#43「机器全隐，含带」），所以 `GET /api/deployments/reserved/packages` 连同它
// 发布的「带 × 时长」表一起退场 —— 租户的价格是**按自己声明报出来的价**
// （`POST /deployments/reserved/quote`，见 `reservedEndpointPriceCents`），不是一张
// 与声明无关的价目表。
// 本文件留下的是**公开面**：落地页计算器是未登录可达的页面，调不到控制面任何端点，
// 所以公开价目只能静态烘焙（map #40 的公开面不在本次去机器化的范围内）。
//
// 纪律（docs/product.md §2 scope note + api-contract.md §8.1）：
// · 只有包价。**内部卡时费率与 source 成本绝不出现于此** —— 落地页比价表/计算器唯一可
//   展示的价格单位是"时长档全含价"；
// · 窗口秒数与档位乘数也不在此文件（价 ÷ 窗口 ÷ 乘数会反推出内部卡时费率）；
//   复核公式在 `reservedPackages.test.ts`（测试不入 bundle）。
// · 表值变更 = 后端定价变更，必须同步重算（`pnpm vitest run src/lib/reservedPackages.test.ts`）。
//
// 与既有文案的一致性锚点：24G 包天 = ¥112.32，落地页块 04 价目表 24G 行（读
// `reservedPackagePriceCents('24G', 1, 'day') / 100` 经 `formatCnyWhole`）与首屏
// `hero.priceFrom` 的「¥112 起」都是此值的取整 —— **文案里不再有价格字面量**，
// 页面上的每一个价格都从这里派生。

export type ReservedTier = 'day' | 'week' | 'month' | 'quarter'
export type PackageBand = '24G' | '48G' | '80G' | '80G-H' | '96G'
export type PackageCards = 1 | 2 | 4

export const RESERVED_TIER_ORDER: readonly ReservedTier[] = ['day', 'week', 'month', 'quarter']
// 顺序 = 后端定价表与包价端点的列出顺序（`openapi.yaml` 的 band key 列表同序）。
export const PACKAGE_BAND_ORDER: readonly PackageBand[] = ['24G', '48G', '80G', '80G-H', '96G']
/** 计算器支持的卡数档——包价按卡数精确（非 单价 × 卡数，两者差在进位）。 */
export const PACKAGE_CARD_COUNTS: readonly PackageCards[] = [1, 2, 4]

/**
 * 已发布包价，CNY 分。五档 GPU 能力带 × 四时长档 × 卡数 {1,2,4}。
 * 数字由后端 `reservedEndpointPriceCents` 公式算出（见测试）。
 */
const PRICE_CENTS: Readonly<Record<PackageBand, Readonly<Record<ReservedTier, Readonly<Record<PackageCards, number>>>>>> = {
  '24G': {
    day: { 1: 11_232, 2: 22_464, 4: 44_928 },
    week: { 1: 61_153, 2: 122_305, 4: 244_609 },
    month: { 1: 243_361, 2: 486_721, 4: 973_441 },
    quarter: { 1: 645_840, 2: 1_291_680, 4: 2_583_360 },
  },
  '48G': {
    day: { 1: 23_760, 2: 47_520, 4: 95_040 },
    week: { 1: 129_360, 2: 258_720, 4: 517_440 },
    month: { 1: 514_800, 2: 1_029_600, 4: 2_059_200 },
    quarter: { 1: 1_366_200, 2: 2_732_400, 4: 5_464_800 },
  },
  '80G': {
    day: { 1: 77_760, 2: 155_520, 4: 311_040 },
    week: { 1: 423_360, 2: 846_720, 4: 1_693_440 },
    month: { 1: 1_684_800, 2: 3_369_600, 4: 6_739_200 },
    quarter: { 1: 4_471_200, 2: 8_942_400, 4: 17_884_800 },
  },
  '80G-H': {
    day: { 1: 142_560, 2: 285_120, 4: 570_240 },
    week: { 1: 776_160, 2: 1_552_320, 4: 3_104_640 },
    month: { 1: 3_088_800, 2: 6_177_600, 4: 12_355_200 },
    quarter: { 1: 8_197_200, 2: 16_394_400, 4: 32_788_800 },
  },
  // 96G 与 80G 逐位相同，这不是巧合也不是复制粘贴的省事：后端 owner 裁定 2026-10-16
  // 把 H20 所在的 96 GB 档单列出来，让它不再借用 80G 那行，费率**保持在 H20 原本
  // 已经付的数**上（后端 gh #220 / ADR-0036），所以没有任何客户看到价格变化。
  // 两行各自独立抄写：它们是两个已发布档位，编辑其一不牵连其二。
  '96G': {
    day: { 1: 77_760, 2: 155_520, 4: 311_040 },
    week: { 1: 423_360, 2: 846_720, 4: 1_693_440 },
    month: { 1: 1_684_800, 2: 3_369_600, 4: 6_739_200 },
    quarter: { 1: 4_471_200, 2: 8_942_400, 4: 17_884_800 },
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
