
import { fail, ok, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import type { ApiKeyRow } from '../../rows'
import { bodyObject, requireFields, resolveOrg } from '../util'

function mintKey(): { key: string; prefix: string } {
  const random = () => Array.from({ length: 32 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)] ?? '0').join('')
  const key = `sk_${random()}`
  return { key, prefix: key.slice(0, 8) }
}

export const coreKeyNotifyRoutes: Route[] = [
  {
    method: 'GET',
    pattern: '/api-keys',
    handler: (ctx) => {
      const g = resolveOrg(ctx)
      if (!g.ok) return
      const org = g.orgId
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
      const g = resolveOrg(ctx)
      if (!g.ok) return
      const org = g.orgId
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['name'])) return
      const minted = mintKey()
      const row: ApiKeyRow = {
        id: newId('key'),
        orgId: org,
        name: String(b.name),
        prefix: minted.prefix,
        key: minted.key,
        scopes: Array.isArray(b.scopes) && b.scopes.length > 0 ? (b.scopes as unknown[]).map(String) : ['**'],
        createdAt: isoNow(ctx.db.now),
      }
      ctx.db.apiKeys.push(row)
      ok(ctx, 201, { key: row.key, keyId: row.id, keyPrefix: row.prefix })
    },
  },
  {
    method: 'DELETE',
    pattern: '/api-keys/:keyId',
    handler: (ctx) => {
      const g = resolveOrg(ctx)
      if (!g.ok) return
      const org = g.orgId
      const row = ctx.db.apiKeys.find((k) => k.id === ctx.params.keyId && k.orgId === org)
      if (!row) return void fail(ctx, 404, 'api-keys.KEY_NOT_FOUND', 'API key not found')
      row.revoked = true
      ok(ctx, 200, { revoked: true })
    },
  },

  {
    method: 'POST',
    pattern: '/api-keys/:keyId/rotate',
    handler: (ctx) => {
      const g = resolveOrg(ctx)
      if (!g.ok) return
      const org = g.orgId
      const row = ctx.db.apiKeys.find((k) => k.id === ctx.params.keyId && k.orgId === org && !k.revoked)
      if (!row) return void fail(ctx, 404, 'api-keys.KEY_NOT_FOUND', 'API key not found')
      const minted = mintKey()
      row.revoked = true
      const next: ApiKeyRow = {
        id: newId('key'),
        orgId: org,
        name: row.name,
        prefix: minted.prefix,
        key: minted.key,
        scopes: row.scopes,
        createdAt: isoNow(ctx.db.now),
      }
      ctx.db.apiKeys.push(next)
      ok(ctx, 201, { key: next.key, keyId: next.id, keyPrefix: next.prefix, oldKeyId: row.id })
    },
  },

  {
    method: 'GET',
    pattern: '/notifications/inbox',
    handler: (ctx) => {
      const g = resolveOrg(ctx)
      if (!g.ok) return
      const org = g.orgId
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
      const unreadTotal = all.filter((n) => n.readAt === null && n.archivedAt === null).length
      ok(ctx, 200, { inbox: page, nextCursor, unreadTotal })
    },
  },
  {
    method: 'POST',
    pattern: '/notifications/inbox/:notificationId/read',
    handler: (ctx) => {
      const g = resolveOrg(ctx)
      if (!g.ok) return
      const org = g.orgId
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Not authenticated')
      const row = ctx.db.notifications.find(
        (n) => n.id === ctx.params.notificationId && n.orgId === org && n.userId === ctx.user!.id,
      )
      if (!row) return void fail(ctx, 404, 'notifications.NOT_FOUND', 'Notification not found')
      row.readAt ??= new Date(ctx.db.now()).toISOString()
      ok(ctx, 200, { read: true })
    },
  },
  {
    method: 'POST',
    pattern: '/notifications/inbox/read-all',
    handler: (ctx) => {
      const g = resolveOrg(ctx)
      if (!g.ok) return
      const org = g.orgId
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
      const g = resolveOrg(ctx)
      if (!g.ok) return
      const org = g.orgId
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
