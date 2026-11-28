
import { fail, ok, type Ctx, type Route } from '../router'
import { newId, isoNow } from '../db'
import { isOperator } from '../operators'
import type { AnnouncementRow, UserRow } from '../rows'
import { bodyObject, requireFields } from './util'

const PUBLIC_LIST_LIMIT = 20
const VALID_KINDS = new Set(['activity', 'announcement'])

function validActionUrl(raw: unknown): raw is string {
  if (raw === undefined || raw === null) return true
  return typeof raw === 'string' && /^\/[^\s\\]*$/.test(raw) && !raw.startsWith('//')
}

function toPublic(row: AnnouncementRow): Record<string, unknown> {
  const { createdBy: _createdBy, updatedAt: _updatedAt, ...pub } = row
  return pub
}

function isLive(row: AnnouncementRow, now: number): boolean {
  const starts = row.startsAt === null || Date.parse(row.startsAt) <= now
  const ends = row.endsAt === null || Date.parse(row.endsAt) > now
  return starts && ends
}

function parseInstant(raw: unknown): string | null | undefined {
  if (raw === undefined) return undefined
  if (raw === null) return null
  const ms = typeof raw === 'string' ? Date.parse(raw) : NaN
  return Number.isNaN(ms) ? undefined : new Date(ms).toISOString()
}

function requireOperator(ctx: Ctx): UserRow | null {
  if (!ctx.user) {
    fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
    return null
  }
  if (!isOperator(ctx.user.id)) {
    fail(ctx, 403, 'admin-guard.NOT_OPERATOR', 'This route is operator-only: the session user is not a declared platform operator')
    return null
  }
  return ctx.user
}

export const announcementsRoutes: Route[] = [
  {
    method: 'GET',
    pattern: '/announcements',
    public: true,
    handler: (ctx) => {
      const now = ctx.db.now()
      const items = ctx.db.announcements
        .filter((a) => isLive(a, now))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt))
        .slice(0, PUBLIC_LIST_LIMIT)
        .map(toPublic)
      ok(ctx, 200, { items })
    },
  },
  {
    method: 'GET',
    pattern: '/admin/announcements',
    handler: (ctx) => {
      if (!requireOperator(ctx)) return
      const items = [...ctx.db.announcements].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      ok(ctx, 200, { items })
    },
  },
  {
    method: 'POST',
    pattern: '/admin/announcements',
    handler: (ctx) => {
      const operator = requireOperator(ctx)
      if (!operator) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['titleZh'])) return
      const kind = b.kind === undefined ? 'announcement' : String(b.kind)
      if (!VALID_KINDS.has(kind)) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `kind must be activity|announcement, got ${kind}`)
        return
      }
      if (!validActionUrl(b.actionUrl)) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'actionUrl must be a console-relative path')
        return
      }
      const startsAt = b.startsAt === undefined ? null : parseInstant(b.startsAt)
      const endsAt = b.endsAt === undefined ? null : parseInstant(b.endsAt)
      if (startsAt === undefined || endsAt === undefined) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'startsAt/endsAt must be ISO instants')
        return
      }
      const row: AnnouncementRow = {
        id: newId('ann'),
        kind: kind as AnnouncementRow['kind'],
        pinned: b.pinned === true,
        titleZh: String(b.titleZh),
        bodyZh: typeof b.bodyZh === 'string' ? b.bodyZh : '',
        titleEn: typeof b.titleEn === 'string' && b.titleEn ? b.titleEn : null,
        bodyEn: typeof b.bodyEn === 'string' ? b.bodyEn : null,
        actionUrl: typeof b.actionUrl === 'string' ? b.actionUrl : null,
        startsAt,
        endsAt,
        createdBy: operator.id,
        createdAt: isoNow(ctx.db.now),
        updatedAt: isoNow(ctx.db.now),
      }
      ctx.db.announcements.push(row)
      ok(ctx, 201, { entry: row })
    },
  },
  {
    method: 'PATCH',
    pattern: '/admin/announcements/:announcementId',
    handler: (ctx) => {
      if (!requireOperator(ctx)) return
      const row = ctx.db.announcements.find((a) => a.id === ctx.params.announcementId)
      if (!row) return void fail(ctx, 404, 'announcements.NOT_FOUND', `Announcement '${ctx.params.announcementId}' not found`)
      const b = bodyObject(ctx)
      if (b.kind !== undefined) {
        const kind = String(b.kind)
        if (!VALID_KINDS.has(kind)) {
          fail(ctx, 400, 'core.INVALID_ARGUMENT', `kind must be activity|announcement, got ${kind}`)
          return
        }
        row.kind = kind as AnnouncementRow['kind']
      }
      if (b.pinned !== undefined) row.pinned = b.pinned === true
      if (b.titleZh !== undefined) row.titleZh = String(b.titleZh)
      if (b.bodyZh !== undefined) row.bodyZh = String(b.bodyZh)
      if (b.titleEn !== undefined) row.titleEn = b.titleEn === null ? null : String(b.titleEn)
      if (b.bodyEn !== undefined) row.bodyEn = b.bodyEn === null ? null : String(b.bodyEn)
      if (b.actionUrl !== undefined) {
        if (!validActionUrl(b.actionUrl)) {
          fail(ctx, 400, 'core.INVALID_ARGUMENT', 'actionUrl must be a console-relative path')
          return
        }
        row.actionUrl = b.actionUrl === null ? null : String(b.actionUrl)
      }
      for (const field of ['startsAt', 'endsAt'] as const) {
        if (b[field] === undefined) continue
        const parsed = parseInstant(b[field])
        if (parsed === undefined) {
          fail(ctx, 400, 'core.INVALID_ARGUMENT', `${field} must be an ISO instant`)
          return
        }
        row[field] = parsed
      }
      row.updatedAt = isoNow(ctx.db.now)
      ok(ctx, 200, { entry: row })
    },
  },
  {
    method: 'DELETE',
    pattern: '/admin/announcements/:announcementId',
    handler: (ctx) => {
      if (!requireOperator(ctx)) return
      const idx = ctx.db.announcements.findIndex((a) => a.id === ctx.params.announcementId)
      if (idx < 0) return void fail(ctx, 404, 'announcements.NOT_FOUND', `Announcement '${ctx.params.announcementId}' not found`)
      ctx.db.announcements.splice(idx, 1)
      ok(ctx, 200, { deleted: true })
    },
  },
]
