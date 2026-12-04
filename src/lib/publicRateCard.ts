import { PUBLIC_RATE_CARD } from './publicRateCard.generated'

export type PublicTier = 'day' | 'week' | 'month' | 'quarter'

export const PUBLIC_TIER_ORDER: readonly PublicTier[] = ['day', 'week', 'month', 'quarter']

export interface PublicWorkload {
  modelSizeB: number
  contextTokens: number
  peakConcurrency: number
}

export interface PublicTierPrice {
  tier: PublicTier
  cents: number
}

export const PUBLIC_SIZE_LADDER = PUBLIC_RATE_CARD.sizeLadder
export const PUBLIC_CONTEXT_LADDER = PUBLIC_RATE_CARD.contextLadder
export const PUBLIC_CONCURRENCY_LADDER = PUBLIC_RATE_CARD.concurrencyLadder

export const PUBLIC_RATE_CARD_PUBLISHED_AT: string = PUBLIC_RATE_CARD.publishedAt

export const PUBLIC_TABLE_ASSUMPTION = {
  contextTokens: 32768,
  peakConcurrency: 8,
} as const

function rungIndexAtLeast(ladder: readonly number[], value: number): number | null {
  if (!Number.isFinite(value) || value <= 0) return null
  const index = ladder.findIndex((rung) => rung >= value)
  return index === -1 ? null : index
}

export function publicPointIndex(sizeIndex: number, contextIndex: number, concurrencyIndex: number): number {
  return (
    sizeIndex * PUBLIC_CONTEXT_LADDER.length * PUBLIC_CONCURRENCY_LADDER.length +
    contextIndex * PUBLIC_CONCURRENCY_LADDER.length +
    concurrencyIndex
  )
}

export function publicClassKey(workload: PublicWorkload): string | null {
  const sizeIndex = rungIndexAtLeast(PUBLIC_SIZE_LADDER, workload.modelSizeB)
  const contextIndex = rungIndexAtLeast(PUBLIC_CONTEXT_LADDER, workload.contextTokens)
  const concurrencyIndex = rungIndexAtLeast(PUBLIC_CONCURRENCY_LADDER, workload.peakConcurrency)
  if (sizeIndex === null || contextIndex === null || concurrencyIndex === null) return null
  return PUBLIC_RATE_CARD.points[publicPointIndex(sizeIndex, contextIndex, concurrencyIndex)] ?? null
}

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

export function publicPriceCents(workload: PublicWorkload, tier: PublicTier): number | undefined {
  return publicTierPrices(workload).find((p) => p.tier === tier)?.cents
}

export function publicSizeRowPrices(modelSizeB: number): PublicTierPrice[] {
  return publicTierPrices({
    modelSizeB,
    contextTokens: PUBLIC_TABLE_ASSUMPTION.contextTokens,
    peakConcurrency: PUBLIC_TABLE_ASSUMPTION.peakConcurrency,
  })
}

export interface PublicSizeInterval {
  maxSizeB: number
  prices: PublicTierPrice[]
}

function sameTierPrices(a: PublicTierPrice[], b: PublicTierPrice[]): boolean {
  if (a.length !== b.length) return false
  return a.every((p, i) => {
    const other = b[i]
    return other !== undefined && other.tier === p.tier && other.cents === p.cents
  })
}

export function publicSizeIntervals(): PublicSizeInterval[] {
  const intervals: PublicSizeInterval[] = []
  for (const sizeB of PUBLIC_SIZE_LADDER) {
    const prices = publicSizeRowPrices(sizeB)
    const last = intervals[intervals.length - 1]
    if (last && prices.length > 0 && sameTierPrices(last.prices, prices)) {
      last.maxSizeB = sizeB
    } else {
      intervals.push({ maxSizeB: sizeB, prices })
    }
  }
  return intervals
}

export function publicStartingPrices(): { day: number; month: number } | null {
  const classes = Object.values(PUBLIC_RATE_CARD.classes)
  const day = Math.min(...classes.map((c) => c.day))
  const month = Math.min(...classes.map((c) => c.month))
  if (!Number.isFinite(day) || !Number.isFinite(month)) return null
  return { day, month }
}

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

export interface PublicTableStartingRow {
  maxSizeB: number
  workload: PublicWorkload
  prices: PublicTierPrice[]
}

export function publicTableStartingRow(): PublicTableStartingRow | null {
  const interval = publicSizeIntervals().find((row) => row.prices.length > 0)
  if (!interval) return null
  return {
    maxSizeB: interval.maxSizeB,
    workload: {
      modelSizeB: interval.maxSizeB,
      contextTokens: PUBLIC_TABLE_ASSUMPTION.contextTokens,
      peakConcurrency: PUBLIC_TABLE_ASSUMPTION.peakConcurrency,
    },
    prices: interval.prices,
  }
}
