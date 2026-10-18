// 「算账」计算器（GH #189）的纯计算层 —— 无 React、无网络、无副作用。消费方两处：
// 公开页 /calculator（src/pages/Calculator.tsx）与落地页 #pricing 的示例账钩子
// （src/pages/landing/pricing.tsx），两者都只经由 `monthlyComparison` 取数。
//
// 三条输出：
//   1. 读者选的形状（带宽 · 卡数 · 时长档）与它的四档全含价；
//   2. 自建全成本（同容量，一个月）：六项明细 + 现金合计 + 其中闲置浪费 + 运维占比；
//   3. 迁移工作量：按现有链路给三腿人日区间。
//
// 纪律（GH #189）：
// · 主张是「省心 / 全流程」，成本论证**只作佐证** —— 计算器不产出竞品单价对比；
// · 六项明细每项都带口径（见 `CALC_ASSUMPTIONS` 与每行的 detail），可被读者复算；
// · 价格只走 `@/lib/reservedPackages`（时长档全含价），内部卡时费率绝不出现。
//
// **这一层不做容量判定**（2026-10-18 裁定）：参数量 → 带宽、并发 → 卡数、
// 常驻小时 → 时长档三条推导整段退役 —— 量化位宽、卸载与上下文让「一个模型要几张卡」
// 不是公开页能替读者做的题，而按一个无实测的 per-card 吞吐去判量级只会误劝退人。
// 读者选形状，容量决定发生在控制台（`POST /sizing/plan`，有显存拆解可核）。
// 于是这里没有「推荐」，也没有非包结论：输入是 (band, cards, tier, 自建月租)，
// 输出只是这些数字的算术。判据与代价见 `docs/landing-calculator.md §1–§2`。
//
// **自建月租点值的取法**（定稿依据、样本与披露义务全在 `docs/landing-calculator.md §2.1`）：
// 每条合格挂牌折 ¥/卡时 → 排序取**点估计中位数** → ×`CARD_HOURS_PER_MONTH`，取整到百位落库；
// FX 与基准月钉在 `RENT_POINT_VALUE_PROVENANCE` 里，页面从那里插值渲染，不写死在文案里。
// 落库值必须带来源等级（`RENT_BASIS`）：「量级」值背后没有行级样本，页面据此换一句
// 不同的来源文案 —— 不许把量级值渲染成与采样值同一种东西。

import {
  reservedPackagePriceCents,
  PACKAGE_CARD_COUNTS,
  RESERVED_TIER_ORDER,
  type PackageCards,
  type ReservedTier,
} from '@/lib/reservedPackages'

export type StackOption = 'public-api' | 'cloud-gpu' | 'own-server' | 'none'

export const STACK_OPTIONS: readonly StackOption[] = ['public-api', 'cloud-gpu', 'own-server', 'none']

/**
 * 自建对照能落账的带宽 = 有市场月租点值的那几档（`CALC_ASSUMPTIONS.rentCnyPerCardMonth`）。
 *
 * 它与价目表的档位集（`PackageBand`）**不同**：80G-H 是已发布档（后端 owner 裁定保留），
 * 但 2026-10-18 的取数判定把它判删档 —— 没有一手样本就没有点值，而自建侧六个数字的
 * 纪律是「读者可复算的公开挂牌口径」，编一个数就是把对客声称换成我们的猜测。价照卖，
 * 自建对照表里没有它。
 *
 * 这个联合类型是「不许凭空造月租」的机器检查：给 `rentCnyPerCardMonth` 加一行而忘了
 * 补 `RENT_BASIS`（或反之），`tsc` 直接红；守卫 `calculator-rent.test.ts` 再钉住
 * 「每一档都有已发布包价」。
 */
export type SelfHostBand = '24G' | '48G' | '80G' | '96G'

/** 带宽选择器的顺序 = 价目表行序去掉没有自建点值的档。 */
export const SELF_HOST_BANDS: readonly SelfHostBand[] = ['24G', '48G', '80G', '96G']

/**
 * 月租点值的来源等级 —— 页面据此选**不同的**来源文案，两条都不能省：
 * · `sampled`：有一手按需挂牌的行级样本，按点估计中位数取的（`docs/… §2.1` 有逐行表）；
 * · `magnitude`：只有量级，没有行级样本 —— 页面上必须称它为量级值并请读者换成自己的
 *   挂牌价，不许让它与采样值长得一模一样。
 */
export type RentBasis = 'sampled' | 'magnitude'

export const RENT_BASIS: Readonly<Record<SelfHostBand, RentBasis>> = {
  '24G': 'magnitude',
  '48G': 'magnitude',
  '80G': 'sampled',
  '96G': 'sampled',
}

/** 一张卡跑满一个月的卡时 —— 冷启动卡时按它折算，挂牌的 ¥/卡时 也按它折成月租。 */
export const CARD_HOURS_PER_MONTH = 720

/**
 * 取数口径的公共常量。页面把这两个值插值进来源文案（locale 里是 `{{month}}` / `{{fx}}`），
 * 所以它们只在这里写一次 —— 写死进中英文案就是两处会各自漂的口径。
 * 汇率按字符串存：CFETS 中间价是 `6.7220`，页面要印的就是那四位，
 * 而前端没有任何算式依赖它（折算发生在取数时，已烘焙进点值）。
 */
export const RENT_POINT_VALUE_PROVENANCE = {
  /** 基准月：所有点值按这一月的公开挂牌取。 */
  baseMonth: '2026-10',
  /** CFETS 中间价（人民币/美元，2026-10-16）—— 海外挂牌折人民币用这一个汇率。 */
  fxCnyPerUsd: '6.7220',
} as const

/**
 * 计算的唯一假设块。每个值都是对客可读的行业口径，不是内部成本：改这里等于改对客声称。
 * 复核面 = 页面上的每条 `calculator.shDetail.*` 文案 + `docs/landing-calculator.md §2/§3`。
 */
export const CALC_ASSUMPTIONS = {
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
  /**
   * 自建：主流 GPU 云同档**按需**单卡月租点值（CNY）。取法见文件头与 `docs/… §2.1`。
   * 这不是内部成本，是我们按公开挂牌取的读者侧基准；页面允许读者改（`CalculatorInput.rentCnyPerCardMonth`）。
   */
  rentCnyPerCardMonth: {
    '24G': 1_600,
    '48G': 3_000,
    '80G': 10_000,
    '96G': 12_100,
  } as const satisfies Record<SelfHostBand, number>,
} as const

/** 计算器的输入面 —— 读者自己选的形状 + 一个可改的自建月租。 */
export interface CalculatorInput {
  /** 你现在怎么跑：只影响迁移工作量。 */
  stack: StackOption
  band: SelfHostBand
  cards: PackageCards
  /** 读者自选时长档：包月价是对照分母，选中的那档另有它自己的全含价。 */
  tier: ReservedTier
  /** 自建侧每卡月租（CNY）。缺省、非有限或为负时按该档点值处理 —— 显式落回，不是静默吞掉。 */
  rentCnyPerCardMonth?: number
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
 *
 * 收显式的每卡月租而不是自己查表：破线判定要绑**读者当前填的**那个租金（§2.1），
 * 所以租金是输入不是常量 —— 查表的事在 `monthlyComparison` 一处做。
 *
 * 边界（`docs/landing-calculator.md §3`）：这是**纯 opex 对照** —— 只计月租、人力、驱动、
 * 故障与冷启动卡时，**不含硬件购置**。摊销不进模型：计进去只会让自建更贵，省略它不会
 * 虚增我们的主张（只在多卡区让我们更该谨慎，而那几格不发结论句）。
 */
export function estimateSelfHostCost(cards: PackageCards, rentCnyPerCardMonth: number): SelfHostEstimate {
  const a = CALC_ASSUMPTIONS
  const rentCny = rentCnyPerCardMonth * cards
  const idleCny = Math.round(rentCny * a.idleShareOfRent)
  const laborCny = Math.round(a.loadedEngineerMonthlyCny * a.opsFte)
  const driverCny = a.driverMaintenanceManDays * a.manDayCny
  const incidentCny = a.incidentManDays * a.manDayCny
  const coldStartHoursMonth = a.coldStartsPerDay * (a.coldStartMinutes / 60) * 30
  const coldStartCny = Math.round((rentCny / CARD_HOURS_PER_MONTH) * coldStartHoursMonth)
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

export interface TierPrice {
  tier: ReservedTier
  /** 该 (band, cards, tier) 的全含价（CNY 分）。 */
  cents: number
}

export interface MonthlyComparison {
  /** 形状（读者选的那两个维度，自建对照按它算）。 */
  band: SelfHostBand
  cards: PackageCards
  /** 判定与六项明细实际用的每卡月租 —— 输入非法时已落回该档点值。 */
  rentCnyPerCardMonth: number
  /** 读者选中的那一档全含价（CNY 分）。 */
  tierCents: number | undefined
  /** 同容量包月全含价（CNY 分）—— 自建对照的分母，窗口固定为「月」。 */
  packageCents: number | undefined
  /** 该形状的四档全含价，按 `RESERVED_TIER_ORDER` —— 读者自选时长，这张表就是比较面。 */
  tierPrices: TierPrice[]
  selfHost: SelfHostEstimate
  /**
   * 自建现金合计 ÷ 同容量包月价 —— 结论句里的那个倍数。
   * **自建现金 < 包月价时为 `null`**：结论句（`calculator.ratioNote`）是这个数的唯一消费者，
   * 破线格子不出现这句、也不代之以反向陈述。六项明细与两个合计永远在屏上，读者自己看得到谁贵。
   */
  ratio: number | null
}

/**
 * 同容量月成本对照：计算器页与落地页钩子的**唯一派生面** —— 两处要显示同一个倍数，
 * 公式因此只在这里落一次（口径仍全在 `CALC_ASSUMPTIONS`）。
 * 注意窗口固定为「月」：`tier` 是读者自选的，对照分母始终是包月价，
 * 与 `ratioNote` 那句「同容量、同一个月」一致。
 */
export function monthlyComparison(input: CalculatorInput): MonthlyComparison {
  const { band, cards, tier } = input
  const pointValue = CALC_ASSUMPTIONS.rentCnyPerCardMonth[band]
  const rent = input.rentCnyPerCardMonth
  const rentCnyPerCardMonth = typeof rent === 'number' && Number.isFinite(rent) && rent >= 0 ? rent : pointValue

  const selfHost = estimateSelfHostCost(cards, rentCnyPerCardMonth)
  const packageCents = reservedPackagePriceCents(band, cards, 'month')
  const packageCny = packageCents === undefined ? undefined : packageCents / 100
  const tierPrices = RESERVED_TIER_ORDER.flatMap((t): TierPrice[] => {
    const cents = reservedPackagePriceCents(band, cards, t)
    return cents === undefined ? [] : [{ tier: t, cents }]
  })

  return {
    band,
    cards,
    rentCnyPerCardMonth,
    tierCents: reservedPackagePriceCents(band, cards, tier),
    packageCents,
    tierPrices,
    selfHost,
    ratio: packageCny === undefined ? null : selfHost.cashTotalCny >= packageCny ? selfHost.cashTotalCny / packageCny : null,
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

/** 计算器支持的全部形状（带宽 × 卡数）—— 页面与守卫共用一处清单，不各写一遍。 */
export const SELF_HOST_SHAPES: ReadonlyArray<{ band: SelfHostBand; cards: PackageCards }> = SELF_HOST_BANDS.flatMap((band) =>
  PACKAGE_CARD_COUNTS.map((cards) => ({ band, cards })),
)
