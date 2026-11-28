// Usage-meter computation shared by billing + observability slices — window
// parsing, rollup records, aggregate wire objects, per-domain GPU-second math.
// Split from handlers/mlops.ts (#37).

import { type Ctx } from '../../router'
import type { StorageUsageRow } from '../../rows'

export function windowFrom(ctx: Ctx): { start: Date; end: Date } {
  const q = ctx.query
  const startRaw = q.get('startDate') ?? q.get('from')
  const endRaw = q.get('endDate') ?? q.get('to')
  const end = endRaw ? new Date(endRaw) : new Date(ctx.db.now())
  const start = startRaw ? new Date(startRaw) : new Date(end.getTime() - 7 * 864e5)
  return { start, end }
}

export function usageRecords(db: Ctx['db'], start: Date, end: Date): { periodStart: string; periodEnd: string; qty: number; costCny: number }[] {
  return db.usage.filter((r) => {
    const t = new Date(r.periodStart).getTime()
    return t >= start.getTime() && t <= end.getTime()
  })
}

export function storageUsageRecords(db: Ctx['db'], orgId: string, start: Date, end: Date): StorageUsageRow[] {
  const startMs = start.getTime()
  const endMs = end.getTime()
  return db.storageUsage.filter((r) => {
    if (r.orgId !== orgId) return false
    const t = new Date(r.periodStart).getTime()
    return t >= startMs && t <= endMs
  })
}

// Real wire shape (metering.queryUsage): {usage: {value, periodStart, periodEnd,
// aggregation, source, rollupLag}} — one aggregate object, no record list.
//
// ADR-0060: the card-seconds are the platform's internal cost ledger — the
// customer-facing faces publish MONEY plus the customer's own count. `unit`
// is therefore always 'cny' on a tenant face, and `count` carries the
// customer's own units (requests / jobs; null when the product is not
// counted).
export function meteredUsage(value: number, start: Date, end: Date, unit?: string, count?: number | null) {
  return {
    value: Number(value.toFixed(4)),
    ...(unit !== undefined ? { unit } : {}),
    ...(count !== undefined ? { count } : {}),
    periodStart: start.toISOString(),
    periodEnd: end.toISOString(),
    aggregation: 'sum',
    source: 'rollup' as const,
    rollupLag: null,
  }
}

// What the org was CHARGED for inference in the window (CNY) — the mock's
// settled money, the same figure the platform reads from its settlement
// ledger.
export function inferenceChargedCny(ctx: Ctx, orgId: string, start: Date, end: Date): number {
  return ctx.db.billingLines
    .filter((l) => l.orgId === orgId)
    .filter((l) => {
      const t = new Date(l.billedAt).getTime()
      return t >= start.getTime() && t <= end.getTime()
    })
    .reduce((s, l) => s + l.costCny, 0)
}

// The customer's own traffic in the window — how many requests it served.
export function inferenceRequestCount(ctx: Ctx, orgId: string, start: Date, end: Date): number {
  return ctx.db.billingLines
    .filter((l) => l.orgId === orgId && l.kind === 'request')
    .filter((l) => {
      const t = new Date(l.billedAt).getTime()
      return t >= start.getTime() && t <= end.getTime()
    }).length
}

// What the org was CHARGED for training in the window (CNY) — the mock prices
// each job's elapsed card time at the card's own rate.
export function trainingChargedCny(ctx: Ctx, orgId: string, start: Date, end: Date): number {
  return ctx.db.jobs
    .filter((j) => j.orgId === orgId)
    .map((j) => {
      const startT = Math.max(new Date(j.createdAt).getTime(), start.getTime())
      const endT = Math.min(ctx.db.now(), end.getTime())
      const seconds = Math.max(0, Math.round((endT - startT) / 1000)) * j.gpuCount
      const rate = ctx.db.gpuTypes.find((g) => g.id === j.gpuType)?.pricePerSecondCny ?? 0
      return seconds * rate
    })
    .reduce((s, c) => s + c, 0)
}

// The customer's own jobs in the window.
export function trainingJobCount(ctx: Ctx, orgId: string, start: Date, end: Date): number {
  return ctx.db.jobs
    .filter((j) => j.orgId === orgId)
    .filter((j) => {
      const t = new Date(j.createdAt).getTime()
      return t >= start.getTime() && t <= end.getTime()
    }).length
}

// Storage charge (CNY) for the window — aggregated strictly from storage usage
// records for the org, independent of inference usage.
export function storageCostCny(ctx: Ctx, orgId: string, start: Date, end: Date): number {
  return storageUsageRecords(ctx.db, orgId, start, end).reduce((s, r) => s + r.costCny, 0)
}
