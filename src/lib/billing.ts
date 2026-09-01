import type { Locale } from '@/i18n/config'

export type DailyPoint = {
  date: string
  cost: number
  tokens: number
  requests: number
}

type RawUsageRecord = {
  periodStart?: string
  periodEnd?: string
  qty?: number
  costCny?: number
  cost?: number
  totalCost?: number
  totalCostCny?: number
  tokens?: number
  totalTokens?: number
  count?: number
}

/**
 * Shared billing rollup — extracted from Billing.tsx so Dashboard and billing charts can reuse.
 * Counts toward token guard baseline; this file is the single source of truth for rollup semantics.
 * Peeled transport: input is already peeled (no { data: { usage } } nesting). Handles only single-level shapes.
 */
export function getBillingRollup(data: unknown): { records?: number; tokens?: number; cost?: number } | null {
  if (data == null) return null
  // Peeled array case (rare for rollup, but handle)
  if (Array.isArray(data)) {
    return data.length > 0 ? { records: data.length } : null
  }
  if (typeof data !== 'object') return null
  const obj = data as Record<string, unknown>
  // Peeled: obj is { usage: [], items: [], data: [], ... } or flat totals. No double-nested data.data.
  let records: number | undefined
  if (Array.isArray(obj.usage)) records = (obj.usage as unknown[]).length
  else if (Array.isArray(obj.items)) records = (obj.items as unknown[]).length
  else if (Array.isArray(obj.records)) records = (obj.records as unknown[]).length
  else if (Array.isArray(obj.data)) records = (obj.data as unknown[]).length
  else if (typeof obj.count === 'number') records = obj.count as number
  let tokens: number | undefined
  if (typeof obj.totalTokens === 'number') tokens = obj.totalTokens as number
  else if (typeof obj.tokens === 'number') tokens = obj.tokens as number
  let cost: number | undefined
  if (typeof obj.totalCostCny === 'number') cost = obj.totalCostCny as number
  else if (typeof obj.totalCost === 'number') cost = obj.totalCost as number
  else if (typeof obj.cost === 'number') cost = obj.cost as number
  else if (typeof obj.totalCostCNY === 'number') cost = obj.totalCostCNY as number
  if (records == null && tokens == null && cost == null) return null
  return { records, tokens, cost }
}

/**
 * Extracts hourly rollup records from peeled billing payloads.
 * Peeled shapes: UsageRecord[] | { usage: UsageRecord[] } | { items: [] } | { data: [] } (single-level).
 * No envelope double-nest handling — transport already peeled outer { data }.
 */
export function extractBillingRecords(raw: unknown): RawUsageRecord[] {
  if (raw == null) return []
  if (Array.isArray(raw)) return raw as RawUsageRecord[]
  if (typeof raw !== 'object') return []
  const obj = raw as Record<string, unknown>
  if (Array.isArray(obj.usage)) return obj.usage as RawUsageRecord[]
  if (Array.isArray(obj.items)) return obj.items as RawUsageRecord[]
  if (Array.isArray(obj.records)) return obj.records as RawUsageRecord[]
  if (Array.isArray(obj.data)) {
    const arr = obj.data as unknown[]
    // Only return if array contains record-like objects or is empty (empty is valid)
    if (arr.length === 0) return arr as RawUsageRecord[]
    const looksLikeRecord = arr.some(
      (x) => x && typeof x === 'object' && ('periodStart' in (x as Record<string, unknown>) || 'costCny' in (x as Record<string, unknown>) || 'qty' in (x as Record<string, unknown>)),
    )
    if (looksLikeRecord) return arr as RawUsageRecord[]
    return []
  }
  return []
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

/**
 * Approximate FX footnote — 1 CNY ≈ $0.14. For display only, not for settlement.
 * Kept as function for locale-awareness; legacy string import kept via compat getter.
 */
export function priceFootnote(locale: Locale = 'zh'): string {
  return locale === 'en' ? '1 CNY ≈ $0.14 · Estimate only' : '1 CNY ≈ $0.14 · 报价为估算'
}
// compat: legacy `priceFootnote` was a string; make function coerce to zh string when used as value
;(priceFootnote as unknown as { toString: () => string }).toString = () => '1 CNY ≈ $0.14 · 报价为估算'
;(priceFootnote as unknown as { valueOf: () => string }).valueOf = () => '1 CNY ≈ $0.14 · 报价为估算'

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
