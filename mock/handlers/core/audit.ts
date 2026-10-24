// The org's audit trail (GET /audit/entries) — the framework's ledger over
// audit_entries. The semantics mirror the mounted module's service exactly:
//
//  · `action` is an exact match, or the 'family.*' prefix form → LIKE '<prefix>%';
//  · `actorId` / `resourceType` / `resourceId` are exact matches;
//  · `after` / `before` are instants (createdAt >= / <=);
//  · the cursor is a keyset on the ULID id (desc: id < cursor, asc: id > cursor);
//  · `total` counts WITH the cursor condition applied — it shrinks page by
//    page, so the console shows it for the first page only;
//  · `nextCursor` is the last row of the page, or null on the last page.
//
// The ledger is READ-ONLY here: the real backend writes a row per mutating
// request through its mutation-audit middleware; the mock's rows are seeded.
//
// The route is MEMBER-VISIBLE (the backend mounts it behind the org-guard
// membership gate): a session in an org the caller does not belong to is a
// 404, never a 403 and never an empty ledger.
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
      // Org isolation: the org must exist AND the caller must be one of its
      // members — the same 404 the backend's org guard answers for a
      // cross-org read (never a 403).
      const member = ctx.db.memberships.some(
        (m) => m.orgId === org.orgId && m.userId === ctx.user!.id,
      )
      if (!member) {
        return void fail(ctx, 404, 'org.ORG_NOT_FOUND', `Org ${org.orgId} not found`, null)
      }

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

/** The service's WHERE clause, in the service's order (id sort). */
function matches(
  row: AuditEntryRow,
  orgId: string,
  f: Filters,
): boolean {
  if (row.orgId !== orgId) return false
  if (f.actorId !== undefined && row.actorId !== f.actorId) return false
  if (f.action !== undefined) {
    // 'family.*' → LIKE '<family>%'; anything else is an exact match.
    const hit = f.action.endsWith('.*')
      ? row.action.startsWith(f.action.slice(0, -1))
      : row.action === f.action
    if (!hit) return false
  }
  if (f.resourceType !== undefined && row.resourceType !== f.resourceType) return false
  if (f.resourceId !== undefined && row.resourceId !== f.resourceId) return false
  // `after` / `before` are INSTANTS, not strings: the wire's `format:
  // date-time` permits an offset (`+08:00`) or a bare day, so compare the
  // parsed instants rather than the lexicographic order of the two texts.
  if (f.after !== undefined && Date.parse(row.createdAt) < Date.parse(f.after)) return false
  if (f.before !== undefined && Date.parse(row.createdAt) > Date.parse(f.before)) return false
  if (f.cursor !== undefined) {
    if (f.order === 'asc' ? row.id <= f.cursor : row.id >= f.cursor) return false
  }
  return true
}
