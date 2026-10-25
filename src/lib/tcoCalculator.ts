// 算账的**纯计算层** —— 页面只渲染，不算数；这一层只算数，不碰网络。
//
// 三条纪律（复核面 = `docs/landing-calculator.md`）：
// · 假设全在 `CALC_ASSUMPTIONS`，每个值都是对客可读的行业口径，不是内部成本；
// · 六项明细每项都带口径（见 `CALC_ASSUMPTIONS` 与每行的 detail），可被读者复算；
// · 价格只走 `@/lib/publicRateCard`（平台自己生成的发布价），内部卡时费率绝不出现。
//
// **这一层不做容量判定**（2026-10-18 裁定，2026-10-21 公开面切流后依然成立）：
// 参数量 → 带宽、并发 → 卡数、常驻小时 → 时长档三条推导整段退役 —— 量化位宽、卸载与
// 上下文让「一个模型要几张卡」无法从参数量推出。公开面现在的口径是：**读者声明负载，
// 平台给发布价**（`@/lib/publicRateCard`），机器对读者隐身。
//
// **自建侧也不带机器形态**（2026-10-24 裁定）：读者只填**他自己那套每月要花多少钱**
// 一个数 —— 没有卡型、没有卡数、没有每卡月租、没有挂牌点值。于是公开面不出现任何
// 机器词汇（显存 / 卡型 / 卡数 / 卡时 / GPU），也不出现任何「我们那几档」：之前自建侧
// 那几个显存桶恰好就是平台自己的档位阶梯，印在公开页上等于把我们的能力表发了出去。
// 取数机制随之整体退场（挂牌点值、来源等级、基准月、FX、复检节奏）：读者填的是
// 他自己的数，我们不再替他取数。
//
// 六项明细的口径不变，只是「设备的钱」那一项的口径从「每卡月租 × 卡数」换成「你填的
// 每月设备成本」：闲置仍是它的拆解（derived，不重复计入），冷启动仍是它的按小时摊销
// （每月 720 开机小时）。
import {
  publicPriceCents,
  publicTierPrices,
  type PublicTier,
  type PublicTierPrice,
  type PublicWorkload,
} from '@/lib/publicRateCard'

export type StackOption = 'public-api' | 'cloud-self' | 'own-server' | 'none'

export const STACK_OPTIONS: readonly StackOption[] = ['public-api', 'cloud-self', 'own-server', 'none']

/** 一台设备跑满一个月的开机小时 —— 冷启动按小时摊销的分母。 */
export const MACHINE_HOURS_PER_MONTH = 720

/**
 * 计算的唯一假设块。每个值都是对客可读的行业口径，不是内部成本：改这里等于改对客声称。
 * 复核面 = 页面上的每条 `calculator.shDetail.*` 文案 + `docs/landing-calculator.md §2/§3`。
 */
export const CALC_ASSUMPTIONS = {
  /** 自建：设备时间的闲置占比（自建无缩容到零，设备按天付、调用按需来）。 */
  idleShareOfMachineCost: 0.7,
  /** 自建：一名运维的月全成本（含税社保），占比 0.25 FTE = 1/4 人力。 */
  loadedEngineerMonthlyCny: 25_000,
  opsFte: 0.25,
  /** 自建：一人日按 ¥1,200（按上面月全成本 / 21 工作日取整）。 */
  manDayCny: 1_200,
  /** 自建：驱动/框架/运行时升级的稳定月度投入（人日）。 */
  driverMaintenanceManDays: 2,
  /** 自建：故障与 on-call 的月度投入（人日，含偶发突发）。 */
  incidentManDays: 1.5,
  /** 自建：冷启动频率与单次冷启动的时长（分钟）—— 自建冷启动是自付的设备占用时间。 */
  coldStartsPerDay: 20,
  coldStartMinutes: 5,
} as const

/** 计算器的输入面 —— 读者声明的负载 + 读者自己那套的每月成本 + 一个时长档。 */
export interface CalculatorInput {
  /** 你现在怎么跑：只影响迁移工作量。 */
  stack: StackOption
  /** 读者声明的负载 —— 公开面的全部输入（模型规模 / 上下文 / 并发）。 */
  workload: PublicWorkload
  /**
   * 读者自己那套每月要花多少钱（CNY）—— **一个数**，没有机器形态。
   * `null` = 还没填：自建侧此时没有合计，也没有倍数（页面上是「—」，不是 ¥0）。
   */
  selfHost: {
    machineMonthlyCny: number | null
  }
  /** 读者自选时长档：发布价是对照分母，选中的那档另有它自己的全含价。 */
  tier: PublicTier
}

export interface SelfHostLine {
  /** i18n key 后缀（`calculator.sh.*` / `calculator.shDetail.*`）。 */
  key: string
  /** 这一行的金额（CNY）；`null` = 读者还没填设备月成本，这一行算不出来。 */
  cny: number | null
  /** true = 已含在别的行里（如闲置浪费含在设备月成本内），不参与合计。 */
  derived: boolean
}

export interface SelfHostEstimate {
  lines: SelfHostLine[]
  /** 现金合计（CNY）—— 六项里 derived 的行不重复计入；`null` = 设备月成本还没填。 */
  cashTotalCny: number | null
  /** 读者填的每月设备成本；`null` = 还没填。 */
  machineMonthlyCny: number | null
  /** 闲置部分（CNY）—— 设备月成本的拆解，不重复计入合计。 */
  idleCny: number | null
  /** 运维相关合计（CNY）= 人力 + 驱动升级 + 故障响应。设备与冷启动是机器的钱，不计。 */
  opsCny: number
  /** 运维相关占现金合计的百分比（0–100，四舍五入到整数）—— 「省麻烦」的可验证形式。
   *  `null` = 没有合计（设备月成本还没填），占比无从谈起。 */
  opsSharePct: number | null
}

/**
 * 自建全成本（读者自己那套，一个月）：六项明细 + 现金合计。
 * 闲置浪费是设备月成本的**拆解**（同一笔钱里没产出调用的部分），故不重复计入合计。
 *
 * 收显式的每月设备成本而不是查表：破线判定要绑**读者自己填的**那个数，
 * 所以成本是输入不是常量 —— 查表的事在 `monthlyComparison` 一处做。
 *
 * 边界（`docs/landing-calculator.md §3`）：这是**纯 opex 对照** —— 只计设备、人力、升级、
 * 故障与冷启动占用时间，**不含硬件购置**。摊销不进模型：计进去只会让自建更贵，省略它
 * 不会虚增我们的主张（只在多套设备区让我们更该谨慎，而那几格不发结论句）。
 */
export function estimateSelfHostCost(machineMonthlyCny: number | null): SelfHostEstimate {
  const a = CALC_ASSUMPTIONS
  const laborCny = Math.round(a.loadedEngineerMonthlyCny * a.opsFte)
  const driverCny = a.driverMaintenanceManDays * a.manDayCny
  const incidentCny = a.incidentManDays * a.manDayCny
  // 运维相关只有「人的时间」那三项：设备与冷启动是机器的钱
  const opsCny = laborCny + driverCny + incidentCny
  const hasMachine = machineMonthlyCny !== null
  const idleCny = hasMachine ? Math.round(machineMonthlyCny * a.idleShareOfMachineCost) : null
  const coldStartHoursMonth = a.coldStartsPerDay * (a.coldStartMinutes / 60) * 30
  const coldStartCny = hasMachine
    ? Math.round((machineMonthlyCny / MACHINE_HOURS_PER_MONTH) * coldStartHoursMonth)
    : null
  const cashTotalCny =
    machineMonthlyCny === null || coldStartCny === null
      ? null
      : machineMonthlyCny + opsCny + coldStartCny

  return {
    lines: [
      { key: 'machine', cny: machineMonthlyCny, derived: false },
      { key: 'labor', cny: laborCny, derived: false },
      { key: 'idle', cny: idleCny, derived: true },
      { key: 'driver', cny: driverCny, derived: false },
      { key: 'incident', cny: incidentCny, derived: false },
      { key: 'coldStart', cny: coldStartCny, derived: false },
    ],
    cashTotalCny,
    machineMonthlyCny,
    idleCny,
    opsCny,
    opsSharePct: cashTotalCny === null ? null : Math.round((opsCny / cashTotalCny) * 100),
  }
}

export interface MonthlyComparison {
  /** 读者声明的负载 —— 对照的两边都对着它。 */
  workload: PublicWorkload
  /** 读者填的每月设备成本（CNY）；`null` = 还没填。 */
  machineMonthlyCny: number | null
  /** 读者选中的那一档发布价（CNY 分）。 */
  tierCents: number | undefined
  /** 同一负载的包月发布价（CNY 分）—— 自建对照的分母，窗口固定为「月」。 */
  packageCents: number | undefined
  /** 该负载的四档发布价，按 `PUBLIC_TIER_ORDER` —— 读者自选时长，这张表就是比较面。 */
  tierPrices: PublicTierPrice[]
  selfHost: SelfHostEstimate
  /**
   * 自建现金合计 ÷ 同一负载的包月发布价 —— 结论句里的那个倍数。
   * **自建现金 < 发布价时为 `null`**：结论句（`calculator.ratioNote`）是这个数的唯一消费者，
   * 破线格子不出现这句、也不代之以反向陈述。六项明细与两个合计永远在屏上，读者自己看得到谁贵。
   * 读者还没填设备月成本时也是 `null` —— 没有自建现金，就没有倍数。
   */
  ratio: number | null
}

/**
 * 同负载月成本对照：计算器页与落地页钩子的**唯一派生面** —— 两处要显示同一个倍数，
 * 公式因此只在这里落一次（口径仍全在 `CALC_ASSUMPTIONS`）。
 * 注意窗口固定为「月」：`tier` 是读者自选的，对照分母始终是包月价，
 * 与 `ratioNote` 那句「同一个月」一致。
 */
export function monthlyComparison(input: CalculatorInput): MonthlyComparison {
  const { workload, tier } = input
  const raw = input.selfHost.machineMonthlyCny
  // 非法输入（NaN / 负数 / 无穷）显式落回「还没填」，不把 NaN 漏进倍数。
  const machineMonthlyCny =
    typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? raw : null
  const selfHost = estimateSelfHostCost(machineMonthlyCny)
  const packageCents = publicPriceCents(workload, 'month')
  const packageCny = packageCents === undefined ? undefined : packageCents / 100
  const cashTotalCny = selfHost.cashTotalCny

  return {
    workload,
    machineMonthlyCny,
    tierCents: publicPriceCents(workload, tier),
    packageCents,
    tierPrices: publicTierPrices(workload),
    selfHost,
    ratio:
      packageCny === undefined || cashTotalCny === null
        ? null
        : cashTotalCny >= packageCny
          ? cashTotalCny / packageCny
          : null,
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
    'cloud-self': [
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
