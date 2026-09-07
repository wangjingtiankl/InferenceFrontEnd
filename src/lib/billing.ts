import type { Locale } from '@/i18n/config'
import { extractBillingRecords, type RawUsageRecord } from '@/lib/resources/billing'

export type DailyPoint = {
  date: string
  cost: number
  tokens: number
  requests: number
}

/**
 * Approximate FX footnote — 1 CNY ≈ $0.14. For display only, not for settlement.
 */
export function priceFootnote(locale: Locale = 'zh'): string {
  return locale === 'en' ? '1 CNY ≈ $0.14 · Estimate only' : '1 CNY ≈ $0.14 · 报价为估算'
}

/**
 * Formats a per-second CNY price with approximate USD footnote.
 * Returns "¥1811.95/s · ≈$253.6700/s" style via Intl (no grouping), or "—" for null.
 */
export function formatCurrencyPair(cny: number | null | undefined, locale: Locale = 'zh'): string {
  if (cny == null || !Number.isFinite(cny)) return '—'
  const usd = cny * 0.14
  try {
    const localeTag = locale === 'en' ? 'en-US' : 'zh-CN'
    const cnyFmt = new Intl.NumberFormat(localeTag, { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol', useGrouping: false }).format(cny)
    const usdFmt = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
      useGrouping: false,
    }).format(usd)
    return `${cnyFmt}/s · ≈${usdFmt}/s`
  } catch {
    return `¥${cny.toFixed(2)}/s · ≈$${usd.toFixed(4)}/s`
  }
}

/**
 * Builds per-day aggregates across inference / training / storage raw payloads.
 * Each day sums costCny + qty (tokens proxy) + record count (requests proxy).
 * Record-shape extraction lives in @/lib/resources/billing (endpoint-shape owner).
 */

export function fmtCnyPerSec(v: number, locale: Locale = 'zh'): string {
  if (!Number.isFinite(v)) return '—'
  try {
    return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'zh-CN', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol', useGrouping: false }).format(v) + '/s'
  } catch {
    return `¥${v.toFixed(2)}/s`
  }
}
export function fmtUsdPerSec(v: number, locale: Locale = 'zh'): string {
  if (!Number.isFinite(v)) return '—'
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', useGrouping: false }).format(v) + '/s'
  } catch {
    return `$${v.toFixed(2)}/s`
  }
}
export function fmtCny(v: number, locale: Locale = 'zh'): string {
  if (!Number.isFinite(v)) return '—'
  try {
    return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'zh-CN', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }).format(v)
  } catch {
    return `¥${v.toFixed(2)}`
  }
}

function dateKeyFromRecord(r: RawUsageRecord): string | null {
  const raw = r.periodStart ?? (r as Record<string, unknown>).date ?? (r as Record<string, unknown>).day
  if (typeof raw === 'string' && raw) {
    const d = new Date(raw)
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10)
    const m = raw.match(/^(\d{4}-\d{2}-\d{2})/)
    if (m) return m[1]!
  }
  return null
}

function numericQty(r: RawUsageRecord): number {
  if (typeof r.qty === 'number' && Number.isFinite(r.qty)) return r.qty
  if (typeof r.tokens === 'number' && Number.isFinite(r.tokens)) return r.tokens
  if (typeof r.totalTokens === 'number' && Number.isFinite(r.totalTokens)) return r.totalTokens
  if (typeof (r as Record<string, unknown>).count === 'number') return (r as Record<string, unknown>).count as number
  return 0
}

function numericCost(r: RawUsageRecord): number {
  if (typeof r.costCny === 'number' && Number.isFinite(r.costCny)) return r.costCny
  if (typeof r.cost === 'number' && Number.isFinite(r.cost)) return r.cost
  if (typeof r.totalCost === 'number' && Number.isFinite(r.totalCost)) return r.totalCost
  if (typeof r.totalCostCny === 'number' && Number.isFinite(r.totalCostCny)) return r.totalCostCny
  if (typeof (r as Record<string, unknown>).totalCostCNY === 'number')
    return (r as Record<string, unknown>).totalCostCNY as number
  return 0
}

export function buildDailySeries(
  inferenceRaw: unknown,
  trainingRaw: unknown,
  storageRaw: unknown,
): DailyPoint[] {
  const all: RawUsageRecord[] = [
    ...extractBillingRecords(inferenceRaw),
    ...extractBillingRecords(trainingRaw),
    ...extractBillingRecords(storageRaw),
  ]
  if (all.length === 0) return []
  const byDay = new Map<string, { cost: number; tokens: number; requests: number }>()
  for (const rec of all) {
    const key = dateKeyFromRecord(rec)
    if (!key) continue
    const prev = byDay.get(key) ?? { cost: 0, tokens: 0, requests: 0 }
    prev.cost += numericCost(rec)
    prev.tokens += numericQty(rec)
    prev.requests += 1
    byDay.set(key, prev)
  }
  const entries = Array.from(byDay.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, agg]) => ({ date, cost: agg.cost, tokens: agg.tokens, requests: agg.requests }))

  if (entries.length === 0 && all.length > 0) {
    const totalCost = all.reduce((s, r) => s + numericCost(r), 0)
    const totalTokens = all.reduce((s, r) => s + numericQty(r), 0)
    const today = new Date().toISOString().slice(0, 10)
    return [{ date: today, cost: totalCost, tokens: totalTokens, requests: all.length }]
  }
  return entries
}
