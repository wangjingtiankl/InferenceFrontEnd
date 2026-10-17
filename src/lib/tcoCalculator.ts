// 「算账」计算器（GH #189）的纯计算层 —— 无 React、无网络、无副作用。消费方两处：
// 公开页 /calculator（src/pages/Calculator.tsx）与落地页 #pricing 的三行示例账钩子
// （src/pages/landing/pricing.tsx），两者都只经由 `monthlyComparison` 取数。
//
// 三条输出：
//   1. 容量建议：参数量 → 卡带宽 + 卡数，日均 token → 端点常驻小时/天 → 时长档；
//   2. 自建全成本（同容量，一个月）：六项明细 + 现金合计 + 其中闲置浪费；
//   3. 迁移工作量：按现有链路给三腿人日区间。
//
// 纪律（GH #189）：
// · 主张是「省心 / 全流程」，成本论证**只作佐证** —— 计算器不产出竞品单价对比；
// · 六项明细每项都带口径（见 `CALC_ASSUMPTIONS` 与每行的 detail），可被读者复算；
// · 价格只走 `@/lib/reservedPackages`（时长档全含价），内部卡时费率绝不出现。
//
// 口径已定稿（GH #194）：`CALC_ASSUMPTIONS` 的假设值与 `RESIDENT_HOURS_TIER_CUTOFFS`
// 的档位阈值是定稿值，定稿依据见 `docs/landing-calculator.md` §2/§3。它们同时是
// **唯一的复核面**：改口径只动这一块。

import {
  reservedPackagePriceCents,
  PACKAGE_CARD_COUNTS,
  RESERVED_TIER_ORDER,
  type PackageCards,
  type ReservedTier,
} from '@/lib/reservedPackages'

export type StackOption = 'public-api' | 'cloud-gpu' | 'own-server' | 'none'
export type ParamBand = '0-7B' | '7-13B' | '13-30B' | '30-70B' | '70B+'

export const STACK_OPTIONS: readonly StackOption[] = ['public-api', 'cloud-gpu', 'own-server', 'none']
export const PARAM_BANDS: readonly ParamBand[] = ['0-7B', '7-13B', '13-30B', '30-70B', '70B+']

/**
 * 自建对照能落账的带宽 = `rentCnyPerCardMonth` 实际有市场月租点值的那几档。
 *
 * 价目表另有 96G（后端 2026-10-16 新增档，见 `reservedPackages`），但**它没有月租点值**：
 * 自建侧六个数字全是读者可复算的公开挂牌口径，编一个数就是把对客声称换成我们的猜测，
 * 所以 96G 不进这张对照表。代价：70B+ 仍走 80G×4、30-70B 仍走 80G×2，而两者都有更
 * 宽的 96G 解（同费率、余量更大）——**要改先取点值**，口径与自洽下限的算法见
 * `docs/landing-calculator.md §2.1`。80G-H 在这里同样不可达（`paramPlan` 只出
 * 24G/48G/80G），但值按同一口径定稿备后续接入，保留。
 *
 * 这个联合类型是「不许凭空造月租」的机器检查：给 `paramPlan` 加一行指向 96G，`tsc` 直接红。
 */
export type SelfHostBand = '24G' | '48G' | '80G' | '80G-H'

/**
 * 计算的唯一假设块（GH #194 定稿口径）。
 * 每个值都是对客可读的行业口径，不是内部成本：改这里等于改对客声称。
 */
export const CALC_ASSUMPTIONS = {
  /** vLLM fp16 单卡保守吞吐（token/s）—— 把日均量折成「端点需常驻几小时/天」。 */
  tokensPerSecPerCard: 500,
  /** 每卡承载的并发流数上限 —— 峰值并发超过即加卡。 */
  streamsPerCard: 8,
  /** 自建：卡时中闲置占比（自建无缩容到零，卡按天付、调用按需来）。 */
  idleShareOfRent: 0.7,
  /** 自建：一名运维的月全成本（含税社保），占比 0.25 FTE = 1/4 人力。 */
  loadedEngineerMonthlyCny: 25_000,
  opsFte: 0.25,
  /** 自建：一人日按 ¥1,200（按上面月全成本 / 21 工作日取整）。 */
  manDayCny: 1_200,
  /** 自建：驱动/框架/CUDA 升级的稳定月度投入（人日）。 */
  driverMaintenanceManDays: 2,
  /** 自建：故障与 on-call 的月度投入（人日，含偶发突发）。 */
  incidentManDays: 1.5,
  /** 自建：冷启动频率与单次冷启动的卡时（分钟）—— 自建冷启动是自付卡时。 */
  coldStartsPerDay: 20,
  coldStartMinutes: 5,
  /** 自建：主流 GPU 云同档单卡月租（CNY，按需 24×7；点值取区间中位）。
      80G 的 ¥14,000 同时是口径自洽下限 —— 低于 ≈¥13,400 时 80G×4 的自建合计会
      跌破同容量包月价，「差额在运维人力与闲置卡时」的结论句即失真。 */
  rentCnyPerCardMonth: { '24G': 1_600, '48G': 3_000, '80G': 14_000, '80G-H': 18_000 } as const,
  /** 参数量 → 卡带宽与最低卡数：fp16 权重 ≈ 2 GB/B 参数，带宽取能装下权重 + 余量的最窄。 */
  paramPlan: {
    '0-7B': { band: '24G', floorCards: 1, weightVramGb: 14 },
    '7-13B': { band: '48G', floorCards: 1, weightVramGb: 26 },
    '13-30B': { band: '80G', floorCards: 1, weightVramGb: 60 },
    '30-70B': { band: '80G', floorCards: 2, weightVramGb: 140 },
    '70B+': { band: '80G', floorCards: 4, weightVramGb: 180 },
  } as const satisfies Record<ParamBand, { band: SelfHostBand; floorCards: PackageCards; weightVramGb: number }>,
} as const

/**
 * 端点常驻小时/天 → 时长档的阈值（GH #194 定稿口径）。
 * 读法：越接近常驻，越该买长档（长档单价最低，但整窗计费，短用即亏）。
 * 低于 `evalFace` 阈值不出包 —— 走 ADR-0047 的限流评估面（无上传、可自选任意
 * ModelScope 链接、超配额即拒），而不是让评估者买一个包时端点。
 */
export const RESIDENT_HOURS_TIER_CUTOFFS = {
  evalFace: 0.5,
  day: 3,
  week: 10,
  month: 20,
} as const

export interface CalculatorInput {
  stack: StackOption
  paramsBand: ParamBand
  dailyTokens: number
  peakConcurrency: number
}

export interface CapacityRecommendation {
  /** package = 有可买的包；eval-face = 量太小，建议走限流评估面；sales = 超出自助容量。 */
  kind: 'package' | 'eval-face' | 'sales'
  /** 出得了包档时必有；恒为 `SelfHostBand` —— 推荐永远不会落在一个没有自建月租的档上。 */
  band?: SelfHostBand
  cards?: PackageCards
  tier?: ReservedTier
  weightVramGb: number
  residentHoursPerDay: number
  /** 该包的已发布全含价（CNY 分）。 */
  packagePriceCents?: number
  /** 同容量逐日买包天档买满 30 天的成本（CNY 分）—— 摊薄对照。 */
  thirtyDayBurstCents?: number
}

/**
 * 输入 → 容量建议。纯函数；非法输入（非有限数 / 负数）按 0 处理。
 */
export function recommendCapacity(input: CalculatorInput): CapacityRecommendation {
  const plan = CALC_ASSUMPTIONS.paramPlan[input.paramsBand]
  const dailyTokens = Number.isFinite(input.dailyTokens) ? Math.max(0, input.dailyTokens) : 0
  const peak = Number.isFinite(input.peakConcurrency) ? Math.max(0, input.peakConcurrency) : 0

  const concurrencyCards = Math.ceil(peak / CALC_ASSUMPTIONS.streamsPerCard)
  const neededCards = Math.max(plan.floorCards, concurrencyCards)
  const cards = PACKAGE_CARD_COUNTS.find((c) => c >= neededCards)

  // 常驻小时/天按实际需要承载的卡数折算（卡越多，同样 token 量占用的常驻时间越短）。
  const capacityPerDay = CALC_ASSUMPTIONS.tokensPerSecPerCard * 3_600 * (cards ?? plan.floorCards)
  const residentHoursPerDay = capacityPerDay > 0 ? Math.min(24, dailyTokens / capacityPerDay) : 0

  if (cards === undefined) {
    return { kind: 'sales', weightVramGb: plan.weightVramGb, residentHoursPerDay }
  }
  if (residentHoursPerDay < RESIDENT_HOURS_TIER_CUTOFFS.evalFace) {
    return { kind: 'eval-face', weightVramGb: plan.weightVramGb, residentHoursPerDay }
  }

  const tier = tierForResidentHours(residentHoursPerDay)
  const packagePriceCents = reservedPackagePriceCents(plan.band, cards, tier)
  const dayPriceCents = reservedPackagePriceCents(plan.band, cards, 'day')
  return {
    kind: 'package',
    band: plan.band,
    cards,
    tier,
    weightVramGb: plan.weightVramGb,
    residentHoursPerDay,
    packagePriceCents,
    thirtyDayBurstCents: dayPriceCents === undefined ? undefined : 30 * dayPriceCents,
  }
}

/** 端点常驻小时/天 → 时长档（升序阈值上取）。 */
function tierForResidentHours(hours: number): ReservedTier {
  const c = RESIDENT_HOURS_TIER_CUTOFFS
  if (hours < c.day) return RESERVED_TIER_ORDER[0] as ReservedTier
  if (hours < c.week) return RESERVED_TIER_ORDER[1] as ReservedTier
  if (hours < c.month) return RESERVED_TIER_ORDER[2] as ReservedTier
  return RESERVED_TIER_ORDER[3] as ReservedTier
}

export interface SelfHostLine {
  /** i18n key 后缀（`calculator.sh.*` / `calculator.shDetail.*`）。 */
  key: string
  cny: number
  /** true = 已含在别的行里（如闲置浪费含在 GPU 月租内），不参与合计。 */
  derived: boolean
}

export interface SelfHostEstimate {
  lines: SelfHostLine[]
  /** 现金合计（CNY）—— 六项里 derived 的行不重复计入。 */
  cashTotalCny: number
  rentCny: number
  idleCny: number
  /** 运维相关合计（CNY）= 人力 + 驱动升级 + 故障响应。卡租、闲置与冷启动卡时是机器的钱，不计。 */
  opsCny: number
  /** 运维相关占现金合计的百分比（0–100，四舍五入到整数）—— 「省麻烦」的可验证形式。 */
  opsSharePct: number
}

/**
 * 自建全成本（同容量、一个月）：六项明细 + 现金合计。
 * 闲置浪费是 GPU 月租的**拆解**（同一笔钱里没产出调用的部分），故不重复计入合计。
 */
export function estimateSelfHostCost(band: SelfHostBand, cards: PackageCards): SelfHostEstimate {
  const a = CALC_ASSUMPTIONS
  const rentCnyPerCard = a.rentCnyPerCardMonth[band]
  const rentCny = rentCnyPerCard * cards
  const idleCny = Math.round(rentCny * a.idleShareOfRent)
  const laborCny = Math.round(a.loadedEngineerMonthlyCny * a.opsFte)
  const driverCny = a.driverMaintenanceManDays * a.manDayCny
  const incidentCny = a.incidentManDays * a.manDayCny
  const coldStartHoursMonth = (a.coldStartsPerDay * (a.coldStartMinutes / 60)) * 30
  const coldStartCny = Math.round((rentCny / 720) * coldStartHoursMonth)
  const cashTotalCny = rentCny + laborCny + driverCny + incidentCny + coldStartCny
  // 运维相关只有「人的时间」那三项：卡租、闲置与冷启动卡时都是机器的钱
  const opsCny = laborCny + driverCny + incidentCny

  return {
    lines: [
      { key: 'rent', cny: rentCny, derived: false },
      { key: 'labor', cny: laborCny, derived: false },
      { key: 'idle', cny: idleCny, derived: true },
      { key: 'driver', cny: driverCny, derived: false },
      { key: 'incident', cny: incidentCny, derived: false },
      { key: 'coldStart', cny: coldStartCny, derived: false },
    ],
    cashTotalCny,
    rentCny,
    idleCny,
    opsCny,
    opsSharePct: Math.round((opsCny / cashTotalCny) * 100),
  }
}

export interface MonthlyComparison {
  rec: CapacityRecommendation
  /** 同容量自建估算；出不了包档（评估面 / 超自助容量）时为 null。 */
  selfHost: SelfHostEstimate | null
  /** 同容量包月全含价（CNY 分）。 */
  packageCents: number | undefined
  /** 自建现金合计 ÷ 包月价 —— 结论句里的那个倍数。 */
  ratio: number | null
}

/**
 * 同容量月成本对照：计算器页与落地页钩子的**唯一派生面** —— 两处要显示同一个倍数，
 * 公式因此只在这里落一次（口径仍全在 `CALC_ASSUMPTIONS`）。
 * 注意窗口固定为「月」：`rec.tier` 可能是包天/包周，对照分母始终是包月价，
 * 与 `ratioNote` 那句「同容量、同一个月」一致。
 */
export function monthlyComparison(input: CalculatorInput): MonthlyComparison {
  const rec = recommendCapacity(input)
  if (!rec.band || !rec.cards) return { rec, selfHost: null, packageCents: rec.packagePriceCents, ratio: null }
  const selfHost = estimateSelfHostCost(rec.band, rec.cards)
  const packageCents = reservedPackagePriceCents(rec.band, rec.cards, 'month')
  return {
    rec,
    selfHost,
    packageCents,
    ratio: packageCents === undefined ? null : selfHost.cashTotalCny / (packageCents / 100),
  }
}

export interface MigrationLeg {
  /** i18n key 后缀（`calculator.mig.*`）。 */
  key: string
  minDays: number
  maxDays: number
}

export interface MigrationEstimate {
  legs: MigrationLeg[]
  minDays: number
  maxDays: number
}

/** 迁移工作量（人日区间，启发式，按现有链路）—— 三腿：接入 / 权重与数据 / 验收回归。 */
export function estimateMigration(stack: StackOption): MigrationEstimate {
  const table: Record<StackOption, MigrationLeg[]> = {
    'public-api': [
      { key: 'wire', minDays: 0.5, maxDays: 1 },
      { key: 'weights', minDays: 0, maxDays: 0.5 },
      { key: 'accept', minDays: 0.5, maxDays: 1 },
    ],
    none: [
      { key: 'wire', minDays: 0.5, maxDays: 1 },
      { key: 'weights', minDays: 0.5, maxDays: 1 },
      { key: 'accept', minDays: 0.5, maxDays: 1 },
    ],
    'cloud-gpu': [
      { key: 'wire', minDays: 1, maxDays: 2 },
      { key: 'weights', minDays: 1, maxDays: 2 },
      { key: 'accept', minDays: 1, maxDays: 1.5 },
    ],
    'own-server': [
      { key: 'wire', minDays: 1, maxDays: 2 },
      { key: 'weights', minDays: 2, maxDays: 3 },
      { key: 'accept', minDays: 1, maxDays: 2 },
    ],
  }
  const legs = table[stack]
  return {
    legs,
    minDays: legs.reduce((s, l) => s + l.minDays, 0),
    maxDays: legs.reduce((s, l) => s + l.maxDays, 0),
  }
}
