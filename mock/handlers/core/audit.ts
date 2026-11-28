import { fail, ok, type Route } from '../../router'
import type { AuditEntryRow } from '../../rows'
import { resolveOrg } from '../util'

export const coreAuditRoutes: Route[] = [
  {
    method: 'GET',
    pattern: '/audit/entries',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Not authenticated')

      const action = ctx.query.get('action') ?? undefined
      const actorId = ctx.query.get('actorId') ?? undefined
      const resourceType = ctx.query.get('resourceType') ?? undefined
      const resourceId = ctx.query.get('resourceId') ?? undefined
      const after = ctx.query.get('after') ?? undefined
      const before = ctx.query.get('before') ?? undefined
      const cursor = ctx.query.get('cursor') ?? undefined
      const order = ctx.query.get('order') === 'asc' ? 'asc' : 'desc'
      const limit = Math.min(Math.max(Number(ctx.query.get('limit') ?? 50) || 50, 1), 200)

      const rows = ctx.db.auditEntries
        .filter((row) => matches(row, org.orgId, {
          action,
          actorId,
          resourceType,
          resourceId,
          after,
          before,
          cursor,
          order,
        }))
        .sort((a, b) => (order === 'asc' ? (a.id < b.id ? -1 : 1) : a.id < b.id ? 1 : -1))

      const page = rows.slice(0, limit)
      const hasMore = rows.length > limit
      const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null
      ok(ctx, 200, { entries: page, total: rows.length, nextCursor })
    },
  },
]

type Filters = {
  action?: string
  actorId?: string
  resourceType?: string
  resourceId?: string
  after?: string
  before?: string
  cursor?: string
  order: 'asc' | 'desc'
}

function matches(
  row: AuditEntryRow,
  orgId: string,
  f: Filters,
): boolean {
  if (row.orgId !== orgId) return false
  if (f.actorId !== undefined && row.actorId !== f.actorId) return false
  if (f.action !== undefined) {
    const hit = f.action.endsWith('.*')
      ? row.action.startsWith(f.action.slice(0, -1))
      : row.action === f.action
    if (!hit) return false
  }
  if (f.resourceType !== undefined && row.resourceType !== f.resourceType) return false
  if (f.resourceId !== undefined && row.resourceId !== f.resourceId) return false
  if (f.after !== undefined && Date.parse(row.createdAt) < Date.parse(f.after)) return false
  if (f.before !== undefined && Date.parse(row.createdAt) > Date.parse(f.before)) return false
  if (f.cursor !== undefined) {
    if (f.order === 'asc' ? row.id <= f.cursor : row.id >= f.cursor) return false
  }
  return true
}
