// 公开面的**唯一**价格来源 —— 平台自己生成的费率卡（ADR-0052 §公开面）。
//
// 真源在后端：`scripts/public-rate-card.ts` 把 `reservedEndpointPriceCents` 的输出
// 写成 `src/lib/publicRateCard.generated.ts`。落地页块 04 与 /calculator 都只读这里，
// 构造上不可能分叉；**前端不得再存在第二张手写价表**（改价 = 后端改价 + 重新生成，
// 校验走 `pnpm check:public-rate-card`）。
//
// 公开面只发布「声明的负载 → 发布价」：档位、卡数、卡型、费率、乘数、窗口秒数
// 一个都不在产物里（后端 `test/public-rate-card.test.ts` 钉这条）。发布价是**起价**：
// 后端按每个规格档**最轻**的实测形态计价，所以公布价不会高于控制台对同档任何模型的
// 报价；平台**没有实测**的负载不发布价（产物里是空），页面回落到「按需报价」——
// 那正是控制台会答「暂不可售」的负载。控制台的报价才是承诺（ADR-0074，gh #261）。
//
// 三条阶梯（模型规模 / 上下文 / 并发）就是报价路径的同一组量化档：读者的声明
// **向上取整**到最近的一档，三轴都向上取整。
import { PUBLIC_RATE_CARD } from './publicRateCard.generated'

/** 平台卖的四段时长窗 —— 与后端的 `ReservedDuration` 一致。 */
export type PublicTier = 'day' | 'week' | 'month' | 'quarter'

export const PUBLIC_TIER_ORDER: readonly PublicTier[] = ['day', 'week', 'month', 'quarter']

/** 读者声明的负载 —— 公开面的全部输入。 */
export interface PublicWorkload {
  /** 模型规模（十亿参数）。 */
  modelSizeB: number
  /** 上下文长度（token）。 */
  contextTokens: number
  /** 端点峰值并发（条流）。 */
  peakConcurrency: number
}

export interface PublicTierPrice {
  tier: PublicTier
  /** 该时长窗的全含价（CNY 分）。 */
  cents: number
}

export const PUBLIC_SIZE_LADDER = PUBLIC_RATE_CARD.sizeLadder
export const PUBLIC_CONTEXT_LADDER = PUBLIC_RATE_CARD.contextLadder
export const PUBLIC_CONCURRENCY_LADDER = PUBLIC_RATE_CARD.concurrencyLadder

/**
 * 公开价目表的**版本日期** —— 这一代价格是哪天发布的。
 *
 * 生成物自带（后端 `scripts/public-rate-card.ts` 写，内容不变则日期不变）：读者
 * 看到的是缓存里的那一代页面，没有这个日期就分不出自己看的是不是现价（gh #63-③）。
 * 日期不是构建日 —— 构建日每次都变，说不了价格的事。
 */
export const PUBLIC_RATE_CARD_PUBLISHED_AT: string = PUBLIC_RATE_CARD.publishedAt

/**
 * 落地页价目表声明的假设负载 —— 表里那一列价是在这个上下文与并发下成立的。
 * 表头必须写明这个假设，否则读者会把「7B 那一行」当成「任何 7B 任何上下文」的价。
 */
export const PUBLIC_TABLE_ASSUMPTION = {
  contextTokens: 32768,
  peakConcurrency: 8,
} as const

/** 阶梯上第一个不小于 `value` 的档位下标；没有这样的档位则 null（装不下）。 */
function rungIndexAtLeast(ladder: readonly number[], value: number): number | null {
  if (!Number.isFinite(value) || value <= 0) return null
  const index = ladder.findIndex((rung) => rung >= value)
  return index === -1 ? null : index
}

/** 负载点在费率卡里的下标 —— 与后端 `publicPointIndex` 同一套布局。 */
export function publicPointIndex(sizeIndex: number, contextIndex: number, concurrencyIndex: number): number {
  return (
    sizeIndex * PUBLIC_CONTEXT_LADDER.length * PUBLIC_CONCURRENCY_LADDER.length +
    contextIndex * PUBLIC_CONCURRENCY_LADDER.length +
    concurrencyIndex
  )
}

/**
 * 声明的负载落在哪个发布价类；`null` = 这个负载**没有发布价** —— 要么平台
 * **没有实测**这个负载点（ADR-0074），要么它装不进公开信封。两种情况页面都
 * 回落到「按需报价」，不猜一个数出来。
 */
export function publicClassKey(workload: PublicWorkload): string | null {
  const sizeIndex = rungIndexAtLeast(PUBLIC_SIZE_LADDER, workload.modelSizeB)
  const contextIndex = rungIndexAtLeast(PUBLIC_CONTEXT_LADDER, workload.contextTokens)
  const concurrencyIndex = rungIndexAtLeast(PUBLIC_CONCURRENCY_LADDER, workload.peakConcurrency)
  if (sizeIndex === null || contextIndex === null || concurrencyIndex === null) return null
  return PUBLIC_RATE_CARD.points[publicPointIndex(sizeIndex, contextIndex, concurrencyIndex)] ?? null
}

/** 声明的负载在四段时长窗上的发布价 —— 空数组 = 没有发布价（原因同 `publicClassKey`）。 */
export function publicTierPrices(workload: PublicWorkload): PublicTierPrice[] {
  const key = publicClassKey(workload)
  if (key === null) return []
  const cls = PUBLIC_RATE_CARD.classes[key as keyof typeof PUBLIC_RATE_CARD.classes]
  if (!cls) return []
  return PUBLIC_TIER_ORDER.flatMap((tier): PublicTierPrice[] => {
    const cents = cls[tier]
    return typeof cents === 'number' ? [{ tier, cents }] : []
  })
}

/** 声明的负载在某个时长窗上的发布价；没有发布价则 undefined。 */
export function publicPriceCents(workload: PublicWorkload, tier: PublicTier): number | undefined {
  return publicTierPrices(workload).find((p) => p.tier === tier)?.cents
}

/**
 * 落地页价目表的一行：某个模型规模在表头声明的假设下的四档价。
 * 表与计算器读的是同一份费率卡（这里与 `publicTierPrices`），两者不可能分叉。
 */
export function publicSizeRowPrices(modelSizeB: number): PublicTierPrice[] {
  return publicTierPrices({
    modelSizeB,
    contextTokens: PUBLIC_TABLE_ASSUMPTION.contextTokens,
    peakConcurrency: PUBLIC_TABLE_ASSUMPTION.peakConcurrency,
  })
}

/** 落地页价目表的一行 —— 一个「规格区间」。 */
export interface PublicSizeInterval {
  /** 区间上界（模型规模十亿参数）—— 页面上这一行的标签（`≤N B`）。 */
  maxSizeB: number
  /** 这个区间在表头假设下的四档价。 */
  prices: PublicTierPrice[]
}

/** 两组价是否逐档相等（比的是时长窗与分，不是数组下标）。 */
function sameTierPrices(a: PublicTierPrice[], b: PublicTierPrice[]): boolean {
  if (a.length !== b.length) return false
  return a.every((p, i) => {
    const other = b[i]
    return other !== undefined && other.tier === p.tier && other.cents === p.cents
  })
}

/**
 * 落地页价目表的行 —— **相邻同价档合并成一个规格区间**。
 *
 * 阶梯上有八档模型规模，但公开价按**价类**发布：0.5B / 1B / 3B 落在同一个价类，
 * 逐档列出会把同一行数字在页面上抄三遍（读者看到的是表格在重复自己）。
 * 合并后一行一区间，标签取区间上界（`≤3B`）—— 区间内任何规格的公开价都等于
 * 这一行，所以这一行对区间内每一个规格都成立。
 *
 * 合并是**数据驱动**的（比的是这一档自己的四档价），不写死哪几档相等：改价或改
 * 阶梯都不用动这段代码，价一散开合并自然解开。
 */
export function publicSizeIntervals(): PublicSizeInterval[] {
  const intervals: PublicSizeInterval[] = []
  for (const sizeB of PUBLIC_SIZE_LADDER) {
    const prices = publicSizeRowPrices(sizeB)
    const last = intervals[intervals.length - 1]
    if (last && sameTierPrices(last.prices, prices)) {
      last.maxSizeB = sizeB
    } else {
      intervals.push({ maxSizeB: sizeB, prices })
    }
  }
  return intervals
}

/**
 * 公开面能给出的起价 —— 全部发布价类里最短与最长两个窗的最低价（首屏「起」的那两个数）。
 * 取的是**类里的最小值**而不是某个负载点的值：不同类之间价格不是单调的（更贵的一档
 * 卡有时反而更便宜），起价必须取全体的最小，否则会漏掉真正最便宜的那档。
 */
export function publicStartingPrices(): { day: number; month: number } | null {
  const classes = Object.values(PUBLIC_RATE_CARD.classes)
  const day = Math.min(...classes.map((c) => c.day))
  const month = Math.min(...classes.map((c) => c.month))
  if (!Number.isFinite(day) || !Number.isFinite(month)) return null
  return { day, month }
}

/**
 * 起价对应的**声明负载** —— 首屏那句「最轻的负载：包天 ¥112 起」买的是什么。
 *
 * 起价取的是全部价类里的最小值（见 `publicStartingPrices`），而页面只给一个数
 * 时，读者没法把它和价目表对上：把这个数点名到一条可报价的声明负载上，读者就能
 * 照着它去控制台报价（gh #72）。
 *
 * 枚举顺序是（规模 → 上下文 → 并发）从轻到重，返回**第一个**价格等于起价的点：
 * 同样便宜的点可能不止一个，从这个最轻的开始，读者沿三根轴往上加都有明确的价目行。
 * 返回 null = 空费率卡（页面不点名，也不猜一个负载出来）。
 */
export function publicStartingWorkload(): PublicWorkload | null {
  const start = publicStartingPrices()
  if (!start) return null
  for (const modelSizeB of PUBLIC_SIZE_LADDER) {
    for (const contextTokens of PUBLIC_CONTEXT_LADDER) {
      for (const peakConcurrency of PUBLIC_CONCURRENCY_LADDER) {
        const priced = publicPriceCents({ modelSizeB, contextTokens, peakConcurrency }, 'day')
        if (priced === start.day) return { modelSizeB, contextTokens, peakConcurrency }
      }
    }
  }
  return null
}
