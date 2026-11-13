// API keys (plaintext returned once on create) + notifications inbox — the
// framework surfaces whose org scope resolves via ?orgId=/body, not the path.
// Split from handlers/core.ts (#37).

import { fail, ok, type Ctx, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import type { ApiKeyRow } from '../../rows'
import { bodyObject, requireFields } from '../util'

export const coreKeyNotifyRoutes: Route[] = [
  // ── API keys (plaintext returned once on create; list never carries it) ──
  {
    method: 'GET',
    pattern: '/api-keys',
    handler: (ctx) => {
      const org = resolveOrgRef(ctx)
      if (!org) return
      // Wire parity with @saaskit/module-api-keys: the row carries keyPrefix
      // (no `prefix` alias) and null lastUsedAt/revokedAt — the console type
      // reads keyPrefix.
      const keys = ctx.db.apiKeys
        .filter((k) => k.orgId === org && !k.revoked)
        .map((k) => ({
          id: k.id,
          orgId: k.orgId,
          name: k.name,
          keyPrefix: k.prefix,
          scopes: k.scopes,
          userId: ctx.user?.id ?? null,
          expiresAt: null,
          lastUsedAt: null,
          revokedAt: null,
          createdAt: k.createdAt,
        }))
      ok(ctx, 200, { keys })
    },
  },
  {
    method: 'POST',
    pattern: '/api-keys',
    handler: (ctx) => {
      const org = resolveOrgRef(ctx)
      if (!org) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['name'])) return
      const random = () => Array.from({ length: 32 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)] ?? '0').join('')
      const plaintext = `sk-${random()}`
      const row: ApiKeyRow = {
        id: newId('key'),
        orgId: org,
        name: String(b.name),
        prefix: plaintext.slice(0, 7),
        key: plaintext,
        // gh #106: a create that leaves scopes unspecified (absent, or the
        // legacy empty list) is stamped with the explicit unrestricted marker —
        // the backend's `scopesOrUnrestrictedDefault`. The mock used to write
        // ['inference'], a scope the platform never issues, so a key copied out
        // of the mock would 403 on every /v1/* call in prod.
        scopes: Array.isArray(b.scopes) && b.scopes.length > 0 ? (b.scopes as unknown[]).map(String) : ['**'],
        createdAt: isoNow(ctx.db.now),
      }
      ctx.db.apiKeys.push(row)
      // Backend shape exactly: {key, keyId, keyPrefix} — plaintext shown once.
      ok(ctx, 201, { key: row.key, keyId: row.id, keyPrefix: row.prefix })
    },
  },
  {
    method: 'DELETE',
    pattern: '/api-keys/:keyId',
    handler: (ctx) => {
      const org = resolveOrgRef(ctx)
      if (!org) return
      const row = ctx.db.apiKeys.find((k) => k.id === ctx.params.keyId && k.orgId === org)
      if (!row) return void fail(ctx, 404, 'api-keys.KEY_NOT_FOUND', 'API key not found')
      row.revoked = true
      ok(ctx, 200, { revoked: true })
    },
  },

  // ── Notifications — the hub's in-app inbox (GET /notifications/inbox +
  //    POST /notifications/inbox/:notificationId/read) plus the two product-side
  //    write routes (read-all + archive). All are per-user AND per-org, exactly
  //    like the vendored hub: the recipient comes from the session, never from
  //    the caller. `status`/`limit`/`cursor` are honored the way listInbox
  //    honors them (newest first, cursor = last id of the page). ──
  {
    method: 'GET',
    pattern: '/notifications/inbox',
    handler: (ctx) => {
      const org = resolveOrgRef(ctx)
      if (!org) return
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Not authenticated')
      const status = ctx.query.get('status') ?? 'all'
      const limit = Math.min(Math.max(Number(ctx.query.get('limit') ?? 20) || 20, 1), 100)
      const cursor = ctx.query.get('cursor') ?? undefined
      const all = ctx.db.notifications
        .filter((n) => n.orgId === org && n.userId === ctx.user!.id)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
      const filtered = all.filter((n) => {
        if (status === 'unread') return n.readAt === null && n.archivedAt === null
        if (status === 'read') return n.readAt !== null && n.archivedAt === null
        if (status === 'archived') return n.archivedAt !== null
        return true
      })
      const start = cursor ? filtered.findIndex((n) => n.id === cursor) + 1 : 0
      const page = filtered.slice(start, start + limit)
      const nextCursor = start + limit < filtered.length ? (page[page.length - 1]?.id ?? null) : null
      // unreadTotal = this user's unread count for the org (read_at IS NULL AND
      // archived_at IS NULL) — a badge number, unaffected by ?status= or ?cursor=.
      const unreadTotal = all.filter((n) => n.readAt === null && n.archivedAt === null).length
      ok(ctx, 200, { inbox: page, nextCursor, unreadTotal })
    },
  },
  {
    method: 'POST',
    pattern: '/notifications/inbox/:notificationId/read',
    handler: (ctx) => {
      const org = resolveOrgRef(ctx)
      if (!org) return
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Not authenticated')
      const row = ctx.db.notifications.find(
        (n) => n.id === ctx.params.notificationId && n.orgId === org && n.userId === ctx.user!.id,
      )
      // Another user's notification is a 404, indistinguishable from a
      // nonexistent one — same no-existence-leak rule as the hub.
      if (!row) return void fail(ctx, 404, 'notifications.NOT_FOUND', 'Notification not found')
      row.readAt ??= new Date(ctx.db.now()).toISOString()
      ok(ctx, 200, { read: true })
    },
  },
  {
    method: 'POST',
    pattern: '/notifications/inbox/read-all',
    handler: (ctx) => {
      const org = resolveOrgRef(ctx)
      if (!org) return
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Not authenticated')
      const now = new Date(ctx.db.now()).toISOString()
      let marked = 0
      for (const n of ctx.db.notifications) {
        if (n.orgId === org && n.userId === ctx.user.id && n.readAt === null && n.archivedAt === null) {
          n.readAt = now
          marked += 1
        }
      }
      ok(ctx, 200, { read: marked })
    },
  },
  {
    method: 'POST',
    pattern: '/notifications/inbox/:notificationId/archive',
    handler: (ctx) => {
      const org = resolveOrgRef(ctx)
      if (!org) return
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Not authenticated')
      const row = ctx.db.notifications.find(
        (n) => n.id === ctx.params.notificationId && n.orgId === org && n.userId === ctx.user!.id,
      )
      if (!row) return void fail(ctx, 404, 'notifications.NOT_FOUND', 'Notification not found')
      row.archivedAt ??= new Date(ctx.db.now()).toISOString()
      ok(ctx, 200, { archived: 1 })
    },
  },
]

// Org resolution for framework surfaces: ?orgId= query wins, body.orgId accepted.
// Same gate as the shared resolveOrg — the backend's org-guard answers a
// claimed org the session does not belong to (or an unknown orgId) with
// `403 org.NOT_A_MEMBER`, fail-closed.
function resolveOrgRef(ctx: Ctx): string | null {
  const fromQuery = ctx.query.get('orgId')
  const fromBody = bodyObject(ctx).orgId
  const orgId = fromQuery || (typeof fromBody === 'string' ? fromBody : '')
  if (!orgId) {
    fail(ctx, 400, 'core.INVALID_ARGUMENT', 'Missing ?orgId= — every org-scoped route requires it', { param: 'orgId' })
    return null
  }
  const member = ctx.user
    ? ctx.db.memberships.some((m) => m.orgId === orgId && m.userId === ctx.user!.id)
    : true
  if (!member) {
    fail(ctx, 403, 'org.NOT_A_MEMBER', `User is not a member of org ${orgId}`)
    return null
  }
  return orgId
}
