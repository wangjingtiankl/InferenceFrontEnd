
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
    return t >= startMs && t < endMs
  })
}
function meteredUsageShape(
  value: number,
  start: Date,
  end: Date,
  source: 'rollup' | 'raw',
  unit?: string,
  count?: number | null,
) {
  return {
    value,
    ...(unit !== undefined ? { unit } : {}),
    ...(count !== undefined ? { count } : {}),
    periodStart: start.toISOString(),
    periodEnd: end.toISOString(),
    aggregation: 'sum',
    source,
    rollupLag: null,
  }
}

export function meteredUsage(value: number, start: Date, end: Date, unit?: string, count?: number | null) {
  return meteredUsageShape(Number(value.toFixed(4)), start, end, 'rollup', unit, count)
}

export function storageMeteredUsage(value: number, start: Date, end: Date, unit?: string, count?: number | null) {
  return meteredUsageShape(value, start, end, 'raw', unit, count)
}

export function inferenceChargedCny(ctx: Ctx, orgId: string, start: Date, end: Date): number {
  return ctx.db.billingLines
    .filter((l) => l.orgId === orgId)
    .filter((l) => {
      const t = new Date(l.billedAt).getTime()
      return t >= start.getTime() && t <= end.getTime()
    })
    .reduce((s, l) => s + l.costCny, 0)
}

export function inferenceRequestCount(ctx: Ctx, orgId: string, start: Date, end: Date): number {
  return ctx.db.billingLines
    .filter((l) => l.orgId === orgId && l.kind === 'request')
    .filter((l) => {
      const t = new Date(l.billedAt).getTime()
      return t >= start.getTime() && t <= end.getTime()
    }).length
}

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

export function trainingJobCount(ctx: Ctx, orgId: string, start: Date, end: Date): number {
  return ctx.db.jobs
    .filter((j) => j.orgId === orgId)
    .filter((j) => {
      const t = new Date(j.createdAt).getTime()
      return t >= start.getTime() && t <= end.getTime()
    }).length
}

export function storageCostCny(ctx: Ctx, orgId: string, start: Date, end: Date): number {
  return storageUsageRecords(ctx.db, orgId, start, end).reduce((s, r) => s + r.chargeCny, 0)
}
