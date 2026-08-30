// System, auth (SaasKit @saaskit/module-auth), orgs, api-keys + framework stub surfaces.
// Envelopes mirror the real backend: ok() = {success:true,data}, errors = {success:false,error:{code,message}}.

import { fail, ok, json, setSessionCookie, clearSessionCookie, type Ctx, type Route } from '../router'
import { newId, isoNow, type ApiKeyRow, type UserRow } from '../db'
import { bodyObject, requireFields } from './util'

const SESSION_TTL_MS = 7 * 864e5

function publicUser(u: UserRow): Record<string, unknown> {
  return { id: u.id, email: u.email, name: u.name, avatarUrl: null, emailVerified: true, createdAt: u.createdAt, updatedAt: u.createdAt }
}

function createSession(ctx: Ctx, user: UserRow): void {
  const token = `mock-${newId('sess').toLowerCase()}${Math.random().toString(36).slice(2, 10)}`
  ctx.db.sessions.set(token, { token, userId: user.id, expiresAt: ctx.db.now() + SESSION_TTL_MS })
  setSessionCookie(ctx, token, SESSION_TTL_MS / 1000)
}

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'org'
  )
}

export const coreRoutes: Route[] = [
  // ── System — bare objects, no envelope (matches @saaskit/core) ──
  {
    method: 'GET',
    pattern: '/ready',
    public: true,
    handler: (ctx) => {
      json(ctx, 200, { status: 'ok', mock: true })
    },
  },
  {
    method: 'GET',
    pattern: '/health',
    public: true,
    handler: (ctx) => {
      json(ctx, 200, { status: 'ok', mock: true })
    },
  },

  // ── Auth ──
  {
    method: 'POST',
    pattern: '/auth/register',
    public: true,
    handler: (ctx) => {
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['email', 'password'])) return
      const email = String(b.email)
      const password = String(b.password)
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'Invalid email or password too short (min 8)', { params: ['email', 'password'] })
        return
      }
      if (ctx.db.users.some((u) => u.email === email)) {
        fail(ctx, 409, 'auth.EMAIL_TAKEN', 'Email already registered')
        return
      }
      const user: UserRow = {
        id: newId('usr'),
        email,
        name: typeof b.name === 'string' && b.name ? b.name : (email.split('@')[0] ?? email),
        password,
        createdAt: isoNow(ctx.db.now),
      }
      ctx.db.users.push(user)
      // Personal org so the console is immediately usable after sign-up; register
      // also establishes the session (module-auth sets the cookie on register).
      const orgName = `${user.name}'s Org`
      ctx.db.orgs.push({ id: newId('org'), name: orgName, slug: slugify(orgName), createdAt: isoNow(ctx.db.now) })
      ctx.db.memberships.push({ orgId: ctx.db.orgs[ctx.db.orgs.length - 1]!.id, userId: user.id, role: 'owner' })
      createSession(ctx, user)
      ok(ctx, 201, { user: publicUser(user) })
    },
  },
  {
    method: 'POST',
    pattern: '/auth/login',
    public: true,
    handler: (ctx) => {
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['email', 'password'])) return
      const user = ctx.db.users.find((u) => u.email === String(b.email) && u.password === String(b.password))
      if (!user) {
        fail(ctx, 401, 'auth.INVALID_CREDENTIALS', 'Invalid email or password')
        return
      }
      createSession(ctx, user)
      ok(ctx, 200, { user: publicUser(user) })
    },
  },
  {
    method: 'POST',
    pattern: '/auth/logout',
    handler: (ctx) => {
      const token = ctx.cookies['session']
      if (token) ctx.db.sessions.delete(token)
      clearSessionCookie(ctx)
      ok(ctx, 200, { ok: true })
    },
  },
  {
    method: 'GET',
    pattern: '/auth/me',
    handler: (ctx) => {
      if (!ctx.user) {
        fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
        return
      }
      ok(ctx, 200, { user: publicUser(ctx.user) })
    },
  },
  {
    // Not present on the real backend (only /auth/me is); the frontend falls back
    // to it when /auth/me fails. It must also 401 when unauthenticated — a 200
    // {user:null} would peel to a truthy object and defeat the login redirect.
    method: 'GET',
    pattern: '/auth/session',
    handler: (ctx) => {
      if (!ctx.user) {
        fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
        return
      }
      ok(ctx, 200, { user: publicUser(ctx.user) })
    },
  },

  // ── Orgs ──
  {
    method: 'GET',
    pattern: '/orgs',
    handler: (ctx) => {
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      const orgs = ctx.db.memberships
        .filter((m) => m.userId === ctx.user!.id)
        .map((m) => {
          const org = ctx.db.orgs.find((o) => o.id === m.orgId)
          return org ? { id: org.id, name: org.name, slug: org.slug, role: m.role, createdAt: org.createdAt } : null
        })
        .filter((o): o is { id: string; name: string; slug: string; role: string; createdAt: string } => o !== null)
      ok(ctx, 200, { orgs })
    },
  },
  {
    method: 'POST',
    pattern: '/orgs',
    handler: (ctx) => {
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['name'])) return
      const name = String(b.name)
      const slug = typeof b.slug === 'string' && b.slug ? b.slug : slugify(name)
      if (ctx.db.orgs.some((o) => o.slug === slug)) {
        fail(ctx, 409, 'org.SLUG_TAKEN', `Slug "${slug}" already in use`)
        return
      }
      const org = { id: newId('org'), name, slug, createdAt: isoNow(ctx.db.now) }
      ctx.db.orgs.push(org)
      ctx.db.memberships.push({ orgId: org.id, userId: ctx.user.id, role: 'owner' })
      ok(ctx, 201, { org })
    },
  },

  // ── API keys (plaintext returned once on create; list never carries it) ──
  {
    method: 'GET',
    pattern: '/api-keys',
    handler: (ctx) => {
      const org = resolveOrgRef(ctx)
      if (!org) return
      const keys = ctx.db.apiKeys
        .filter((k) => k.orgId === org && !k.revoked)
        .map((k) => ({
          id: k.id,
          orgId: k.orgId,
          name: k.name,
          keyPrefix: k.prefix,
          prefix: k.prefix, // frontend ApiKey type reads `prefix`
          scopes: k.scopes,
          userId: ctx.user?.id ?? null,
          expiresAt: null,
          revoked: false,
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
        scopes: Array.isArray(b.scopes) ? (b.scopes as unknown[]).map(String) : ['inference'],
        createdAt: isoNow(ctx.db.now),
      }
      ctx.db.apiKeys.push(row)
      // Backend shape {key, keyId, keyPrefix} + the fields ApiKeys.tsx renders inline.
      ok(ctx, 201, {
        key: row.key,
        keyId: row.id,
        keyPrefix: row.prefix,
        id: row.id,
        name: row.name,
        prefix: row.prefix,
        scopes: row.scopes,
        createdAt: row.createdAt,
      })
    },
  },
  {
    method: 'DELETE',
    pattern: '/api-keys/:id',
    handler: (ctx) => {
      const org = resolveOrgRef(ctx)
      if (!org) return
      const row = ctx.db.apiKeys.find((k) => k.id === ctx.params.id && k.orgId === org)
      if (!row) return void fail(ctx, 404, 'api-keys.KEY_NOT_FOUND', 'API key not found')
      row.revoked = true
      ok(ctx, 200, { revoked: true, deleted: true })
    },
  },

  // ── Framework stubs (no console page consumes these today; kept for parity) ──
  {
    method: 'GET',
    pattern: '/notifications',
    handler: (ctx) => {
      const org = resolveOrgRef(ctx)
      if (!org) return
      ok(ctx, 200, { notifications: ctx.db.notifications.filter((n) => n.orgId === org) })
    },
  },
  {
    method: 'GET',
    pattern: '/audit',
    handler: (ctx) => {
      const org = resolveOrgRef(ctx)
      if (!org) return
      ok(ctx, 200, { records: ctx.db.auditEvents.filter((a) => a.orgId === org) })
    },
  },
  {
    method: 'GET',
    pattern: '/webhooks',
    handler: (ctx) => {
      const org = resolveOrgRef(ctx)
      if (!org) return
      ok(ctx, 200, { webhooks: ctx.db.webhooks.filter((w) => w.orgId === org) })
    },
  },
]

// Org resolution for framework surfaces: ?orgId= query wins, body.orgId accepted.
function resolveOrgRef(ctx: Ctx): string | null {
  const fromQuery = ctx.query.get('orgId')
  if (fromQuery) {
    if (!ctx.db.orgs.some((o) => o.id === fromQuery)) {
      fail(ctx, 404, 'org.ORG_NOT_FOUND', `Org ${fromQuery} not found`)
      return null
    }
    return fromQuery
  }
  const fromBody = bodyObject(ctx).orgId
  if (typeof fromBody === 'string' && fromBody) {
    if (!ctx.db.orgs.some((o) => o.id === fromBody)) {
      fail(ctx, 404, 'org.ORG_NOT_FOUND', `Org ${fromBody} not found`)
      return null
    }
    return fromBody
  }
  fail(ctx, 400, 'core.INVALID_ARGUMENT', 'Missing ?orgId= — every org-scoped route requires it', { param: 'orgId' })
  return null
}
