import { unwrapEnvelope, pickArray, unwrapArray } from '@/lib/unwrap'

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
 */
export function getBillingRollup(data: unknown): { records?: number; tokens?: number; cost?: number } | null {
  if (!data || typeof data !== 'object') return null
  const obj = data as Record<string, unknown>
  const unwrap = (v: unknown): Record<string, unknown> | null => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null
    const r = v as Record<string, unknown>
    if ('data' in r && r.data && typeof r.data === 'object' && !Array.isArray(r.data))
      return r.data as Record<string, unknown>
    if ('usage' in r && Array.isArray(r.usage)) return r as Record<string, unknown>
    if ('items' in r && Array.isArray(r.items)) return r as Record<string, unknown>
    if ('result' in r && r.result && typeof r.result === 'object' && !Array.isArray(r.result))
      return r.result as Record<string, unknown>
    return null
  }
  const target = unwrap(obj) ?? obj
  let records: number | undefined
  if (Array.isArray((target as Record<string, unknown>).usage))
    records = ((target as Record<string, unknown>).usage as unknown[]).length
  else if (Array.isArray((target as Record<string, unknown>).items))
    records = ((target as Record<string, unknown>).items as unknown[]).length
  else if (Array.isArray((target as Record<string, unknown>).__array))
    records = ((target as Record<string, unknown>).__array as unknown[]).length
  else if (Array.isArray((target as Record<string, unknown>).data))
    records = ((target as Record<string, unknown>).data as unknown[]).length
  else if (typeof (target as Record<string, unknown>).count === 'number')
    records = (target as Record<string, unknown>).count as number
  let tokens: number | undefined
  if (typeof (target as Record<string, unknown>).totalTokens === 'number')
    tokens = (target as Record<string, unknown>).totalTokens as number
  else if (typeof (target as Record<string, unknown>).tokens === 'number')
    tokens = (target as Record<string, unknown>).tokens as number
  let cost: number | undefined
  if (typeof (target as Record<string, unknown>).totalCostCny === 'number')
    cost = (target as Record<string, unknown>).totalCostCny as number
  else if (typeof (target as Record<string, unknown>).totalCost === 'number')
    cost = (target as Record<string, unknown>).totalCost as number
  else if (typeof (target as Record<string, unknown>).cost === 'number')
    cost = (target as Record<string, unknown>).cost as number
  else if (typeof (target as Record<string, unknown>).totalCostCNY === 'number')
    cost = (target as Record<string, unknown>).totalCostCNY as number
  if (records == null && tokens == null && cost == null) return null
  return { records, tokens, cost }
}

export function formatBillingCost(cost: number): string {
  return `¥${cost.toFixed(2)}`
}

/**
 * Extracts hourly rollup records from the varied billing envelope shapes.
 * Handles { usage: UsageRecord[] }, { data: { usage: [] } }, { data: [] }, bare array, { items: [] }.
 */
export function extractBillingRecords(raw: unknown): RawUsageRecord[] {
  if (raw == null) return []
  // try unwrap path via shared unwrap helpers first
  const viaPick = pickArray<RawUsageRecord>(raw, 'usage')
  if (viaPick.length > 0) return viaPick
  const viaItems = pickArray<RawUsageRecord>(raw, 'items')
  if (viaItems.length > 0) return viaItems
  const viaData = pickArray<RawUsageRecord>(raw, 'data')
  if (viaData.length > 0) {
    // filter to only record-like objects (has periodStart / costCny / qty)
    const recs = viaData.filter(
      (r) =>
        r != null &&
        typeof r === 'object' &&
        ('periodStart' in (r as Record<string, unknown>) ||
          'qty' in (r as Record<string, unknown>) ||
          'costCny' in (r as Record<string, unknown>)),
    )
    if (recs.length > 0) return recs as RawUsageRecord[]
    // if data array is not record-like, it may still be the usage array wrapped once
    // e.g. { data: { usage: [...] } } already handled by pickArray('usage') above, so return empty
    return []
  }
  // envelope unwrapped fallback
  const unwrapped = unwrapEnvelope<unknown>(raw)
  if (Array.isArray(unwrapped)) return unwrapped as RawUsageRecord[]
  if (unwrapped && typeof unwrapped === 'object') {
    const r = unwrapped as Record<string, unknown>
    if (Array.isArray(r.usage)) return r.usage as RawUsageRecord[]
    if (Array.isArray(r.items)) return r.items as RawUsageRecord[]
    if (Array.isArray(r.data)) {
      const arr = r.data as unknown[]
      const isRec = arr.some(
        (x) => x && typeof x === 'object' && ('periodStart' in (x as Record<string, unknown>) || 'costCny' in (x as Record<string, unknown>)),
      )
      if (isRec) return arr as RawUsageRecord[]
    }
    // generic unwrapArray fallback
    const generic = unwrapArray<RawUsageRecord>(raw, ['usage', 'items', 'data', 'records'])
    if (generic.length > 0) return generic
  }
  return []
}

function dateKeyFromRecord(r: RawUsageRecord): string | null {
  const raw = r.periodStart ?? (r as Record<string, unknown>).date ?? (r as Record<string, unknown>).day
  if (typeof raw === 'string' && raw) {
    const d = new Date(raw)
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10)
    // already YYYY-MM-DD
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
 * Builds per-day aggregates across inference / training / storage raw payloads.
 * Each day sums costCny + qty (tokens proxy) + record count (requests proxy).
 */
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

  // synthesize case: if all cost/tokens zero but raw had no periodStart (e.g., totals-only envelope),
  // fall back to entry-per-category daily placeholder so chart still renders single point
  if (entries.length === 0 && all.length > 0) {
    const totalCost = all.reduce((s, r) => s + numericCost(r), 0)
    const totalTokens = all.reduce((s, r) => s + numericQty(r), 0)
    // use today as bucket
    const today = new Date().toISOString().slice(0, 10)
    return [{ date: today, cost: totalCost, tokens: totalTokens, requests: all.length }]
  }
  return entries
}
