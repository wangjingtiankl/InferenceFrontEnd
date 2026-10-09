// Usage-meter computation shared by billing + observability slices — window
// parsing, rollup records, aggregate wire objects, per-domain GPU-second math.
// Split from handlers/mlops.ts (#37).

import { type Ctx } from '../../router'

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

// Real wire shape (metering.queryUsage): {usage: {value, periodStart, periodEnd,
// aggregation, source, rollupLag}} — one aggregate object, no record list. value is
// GPU-seconds for the inference/training meters and the CNY charge for storage.
export function meteredUsage(value: number, start: Date, end: Date, unit?: string) {
  return {
    value: Number(value.toFixed(4)),
    ...(unit !== undefined ? { unit } : {}),
    periodStart: start.toISOString(),
    periodEnd: end.toISOString(),
    aggregation: 'sum',
    source: 'rollup' as const,
    rollupLag: null,
  }
}

// Inference GPU-seconds for the window — the billed lines carry real gpu-second
// quantities (request forward-pass + occupancy cold/idle), same meter the real
// backend rolls up.
export function inferenceGpuSeconds(ctx: Ctx, orgId: string, start: Date, end: Date): number {
  return ctx.db.billingLines
    .filter((l) => l.orgId === orgId)
    .filter((l) => {
      const t = new Date(l.billedAt).getTime()
      return t >= start.getTime() && t <= end.getTime()
    })
    .reduce((s, l) => s + l.billedGpuSeconds, 0)
}

// Training GPU-seconds for the window — elapsed job time × gpuCount per job.
export function trainingGpuSeconds(ctx: Ctx, orgId: string, start: Date, end: Date): number {
  return ctx.db.jobs
    .filter((j) => j.orgId === orgId)
    .map((j) => {
      const startT = Math.max(new Date(j.createdAt).getTime(), start.getTime())
      const endT = Math.min(ctx.db.now(), end.getTime())
      return Math.max(0, Math.round((endT - startT) / 1000)) * j.gpuCount
    })
    .reduce((s, q) => s + q, 0)
}

// Storage charge (CNY) for the window — ~10% of the seeded inference cost basis.
export function storageCostCny(ctx: Ctx, start: Date, end: Date): number {
  return usageRecords(ctx.db, start, end).reduce((s, r) => s + r.costCny * 0.1, 0)
}
