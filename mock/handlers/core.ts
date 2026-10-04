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


/** normalizePhone-lite (module-auth): E.164 passes; 11-digit mainland
 *  numbers get +86 prepended; anything else passes for the format check. */
function normalizeMockPhone(raw: string): string {
  return raw.startsWith('+') ? raw : raw.length === 11 && raw.startsWith('1') ? `+86${raw}` : raw
}

/** Consume a stored OTP (mirrors verifyPhoneCode: expiry → 410,
 *  mismatch increments attempts → 401, match consumes → true). */
function consumePhoneOtp(ctx: Ctx, rawPhone: string, code: string): boolean {
  const phone = rawPhone.startsWith('+') ? rawPhone : rawPhone.length === 11 && rawPhone.startsWith('1') ? `+86${rawPhone}` : rawPhone
  const otp = ctx.db.phoneOtps.get(phone)
  if (!otp || otp.consumed) {
    // missing = consumed (or never sent) → replay surfaces as INVALID_OTP,
    // mirroring verifyPhoneCode's consumed-code branch
    fail(ctx, 401, 'auth.INVALID_OTP', 'Invalid OTP code')
    return false
  }
  if (otp.expiresAt <= ctx.db.now()) {
    fail(ctx, 410, 'auth.OTP_EXPIRED', 'OTP expired')
    return false
  }
  if (otp.attempts >= 5) {
    ctx.db.phoneOtps.delete(phone)
    fail(ctx, 429, 'auth.OTP_ATTEMPTS_EXCEEDED', 'Too many OTP attempts')
    return false
  }
  if (otp.code !== code) {
    otp.attempts += 1
    fail(ctx, 401, 'auth.INVALID_OTP', 'Invalid OTP code')
    return false
  }
  // Keep the row: the resend interval keys off sentAt, and a replayed code
  // after consumption must answer 401 (module-auth's consumed-code branch).
  otp.consumed = true
  return true
}

/** Phone-aware user shape (module-auth returns phone/phoneVerified). */
function withPhone(u: UserRow): Record<string, unknown> {
  return { ...publicUser(u), phone: u.phone ?? null, phoneVerified: true }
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

/** orgMemberSchema wire shape (module-org): joinedAt falls back to the org's
 * createdAt for seed rows that never recorded one. */
function memberToWire(
  ctx: Ctx,
  orgCreatedAt: string,
  m: { userId: string; role: 'owner' | 'admin' | 'member'; joinedAt?: string },
): Record<string, unknown> {
  const u = ctx.db.users.find((x) => x.id === m.userId)
  return {
    userId: m.userId,
    role: m.role,
    joinedAt: m.joinedAt ?? orgCreatedAt,
    user: u ? { id: u.id, name: u.name, email: u.email, avatarUrl: null } : null,
  }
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
      const orgName = user.phone ? 'Personal workspace' : `${user.name}'s Org`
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
  // ── Phone OTP auth (module-auth /auth/phone/*) — mirrors the real wire:
  // codes are consumed on verify, resend interval 60s, unknown phone
  // login → 404 auth.USER_NOT_FOUND. Mock has no SMS channel, so send-code
  // returns the code as `devCode` for dev/testability.
  {
    method: 'POST',
    pattern: '/auth/phone/send-code',
    public: true,
    handler: (ctx) => {
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['phone'])) return
      const phone = normalizeMockPhone(String(b.phone))
      if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
        fail(ctx, 400, 'auth.INVALID_PHONE', 'Invalid phone number')
        return
      }
      const existing = ctx.db.phoneOtps.get(phone)
      if (existing && existing.sentAt + 60_000 > ctx.db.now()) {
        const retryAfter = Math.ceil((existing.sentAt + 60_000 - ctx.db.now()) / 1000)
        fail(ctx, 429, 'auth.OTP_RATE_LIMITED', 'OTP resend too frequent', undefined, { 'Retry-After': String(retryAfter) })
        return
      }
      const code = String(Math.floor(100000 + Math.random() * 900000))
      const expiresAt = ctx.db.now() + 5 * 60_000
      ctx.db.phoneOtps.set(phone, { code, sentAt: ctx.db.now(), expiresAt, attempts: 0 })
      ok(ctx, 200, { phone, expiresAt: new Date(expiresAt).toISOString(), devCode: code })
    },
  },
  {
    method: 'POST',
    pattern: '/auth/phone/register',
    public: true,
    handler: (ctx) => {
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['phone', 'code'])) return
      const phone = normalizeMockPhone(String(b.phone))
      if (!consumePhoneOtp(ctx, phone, String(b.code))) return
      if (ctx.db.users.some((u) => u.phone === phone)) {
        fail(ctx, 409, 'auth.PHONE_TAKEN', 'Phone already registered')
        return
      }
      const user: UserRow = {
        id: newId('usr'),
        email: `${phone}@phone.local`,
        name: typeof b.name === 'string' && b.name ? b.name : phone,
        password: `phone-${newId('otp').toLowerCase()}`,
        phone,
        createdAt: isoNow(ctx.db.now),
      }
      ctx.db.users.push(user)
      const orgName = 'Personal workspace'
      ctx.db.orgs.push({ id: newId('org'), name: orgName, slug: slugify(orgName), createdAt: isoNow(ctx.db.now) })
      ctx.db.memberships.push({ orgId: ctx.db.orgs[ctx.db.orgs.length - 1]!.id, userId: user.id, role: 'owner' })
      createSession(ctx, user)
      ok(ctx, 201, { user: withPhone(user) })
    },
  },
  {
    method: 'POST',
    pattern: '/auth/phone/login',
    public: true,
    handler: (ctx) => {
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['phone', 'code'])) return
      const phone = normalizeMockPhone(String(b.phone))
      if (!consumePhoneOtp(ctx, phone, String(b.code))) return
      const user = ctx.db.users.find((u) => u.phone === phone)
      if (!user) {
        fail(ctx, 404, 'auth.USER_NOT_FOUND', 'User not found')
        return
      }
      createSession(ctx, user)
      ok(ctx, 200, { user: withPhone(user) })
    },
  },
  {
    // Reactive session renewal: apiFetch replays a 401'd guarded request once
    // after this rotates the cookie (frontend-contract §2.1 semantics).
    method: 'POST',
    pattern: '/auth/refresh',
    public: true,
    handler: (ctx) => {
      const token = ctx.cookies['session']
      const session = token ? ctx.db.sessions.get(token) : undefined
      if (!token || !session || session.expiresAt <= ctx.db.now()) {
        fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
        return
      }
      ctx.db.sessions.delete(token)
      const user = ctx.db.users.find((u) => u.id === session.userId)
      if (!user) {
        fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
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
      ctx.db.memberships.push({ orgId: org.id, userId: ctx.user.id, role: 'owner', joinedAt: org.createdAt })
      ok(ctx, 201, { org })
    },
  },

  // ── Org members (framework @saaskit/module-org) — orgId is a PATH param on these
  // routes (resolveOrg steals :orgId), so the console calls /orgs/{orgId}/members
  // WITHOUT ?orgId=. Statuses mirror the module: USER_NOT_FOUND/NOT_A_MEMBER → 404,
  // ALREADY_MEMBER → 409, LAST_OWNER → 400. Like the real module, mutations do NOT
  // check the caller's role — the console gates its affordances on myRole instead.
  {
    method: 'GET',
    pattern: '/orgs/:orgId',
    handler: (ctx) => {
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      const org = ctx.db.orgs.find((o) => o.id === ctx.params.orgId)
      if (!org) return void fail(ctx, 404, 'org.NOT_FOUND', `Organization not found: ${ctx.params.orgId}`)
      const rows = ctx.db.memberships.filter((m) => m.orgId === org.id)
      const mine = rows.find((m) => m.userId === ctx.user!.id)
      ok(ctx, 200, {
        org: { id: org.id, name: org.name, slug: org.slug, logoUrl: null, createdAt: org.createdAt, updatedAt: org.createdAt },
        memberCount: rows.length,
        myRole: mine?.role ?? null,
      })
    },
  },
  {
    method: 'GET',
    pattern: '/orgs/:orgId/members',
    handler: (ctx) => {
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      const org = ctx.db.orgs.find((o) => o.id === ctx.params.orgId)
      if (!org) return void fail(ctx, 404, 'org.NOT_FOUND', `Organization not found: ${ctx.params.orgId}`)
      const page = Math.max(1, Number(ctx.query.get('page') ?? '1') || 1)
      const pageSize = Math.min(100, Math.max(1, Number(ctx.query.get('pageSize') ?? '20') || 1))
      const rows = ctx.db.memberships
        .filter((m) => m.orgId === org.id)
        .sort((a, b) => (b.joinedAt ?? org.createdAt).localeCompare(a.joinedAt ?? org.createdAt))
      const members = rows
        .slice((page - 1) * pageSize, page * pageSize)
        .map((m) => memberToWire(ctx, org.createdAt, m))
      // module-org listMembers wraps ok({members}, {page, pageSize, total}) — meta travels
      json(ctx, 200, { success: true, data: { members }, meta: { page, pageSize, total: rows.length } })
    },
  },
  {
    method: 'POST',
    pattern: '/orgs/:orgId/members',
    handler: (ctx) => {
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      const org = ctx.db.orgs.find((o) => o.id === ctx.params.orgId)
      if (!org) return void fail(ctx, 404, 'org.NOT_FOUND', `Organization not found: ${ctx.params.orgId}`)
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['userId'])) return
      const userId = String(b.userId)
      const role = b.role === undefined ? 'member' : String(b.role)
      if (role !== 'owner' && role !== 'admin' && role !== 'member') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `role must be owner|admin|member, got ${role}`)
        return
      }
      if (!ctx.db.users.some((u) => u.id === userId)) {
        fail(ctx, 404, 'org.USER_NOT_FOUND', `User not found: ${userId}`)
        return
      }
      if (ctx.db.memberships.some((m) => m.orgId === org.id && m.userId === userId)) {
        fail(ctx, 409, 'org.ALREADY_MEMBER', `User ${userId} is already a member of org ${org.id}`)
        return
      }
      const joinedAt = isoNow(ctx.db.now)
      ctx.db.memberships.push({ orgId: org.id, userId, role, joinedAt })
      const member = memberToWire(ctx, org.createdAt, { orgId: org.id, userId, role, joinedAt })
      ok(ctx, 201, { member })
    },
  },
  {
    method: 'PATCH',
    pattern: '/orgs/:orgId/members/:userId',
    handler: (ctx) => {
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      const org = ctx.db.orgs.find((o) => o.id === ctx.params.orgId)
      if (!org) return void fail(ctx, 404, 'org.NOT_FOUND', `Organization not found: ${ctx.params.orgId}`)
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['role'])) return
      const role = String(b.role)
      if (role !== 'owner' && role !== 'admin' && role !== 'member') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `role must be owner|admin|member, got ${role}`)
        return
      }
      const row = ctx.db.memberships.find((m) => m.orgId === org.id && m.userId === ctx.params.userId)
      if (!row) return void fail(ctx, 404, 'org.NOT_A_MEMBER', `User ${ctx.params.userId} is not a member of org ${org.id}`)
      if (row.role === 'owner' && role !== 'owner' && ctx.db.memberships.filter((m) => m.orgId === org.id && m.role === 'owner').length <= 1) {
        fail(ctx, 400, 'org.LAST_OWNER', 'Cannot demote the last owner of an organization')
        return
      }
      row.role = role
      const member = memberToWire(ctx, org.createdAt, row)
      ok(ctx, 200, { member })
    },
  },
  {
    method: 'DELETE',
    pattern: '/orgs/:orgId/members/:userId',
    handler: (ctx) => {
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      const org = ctx.db.orgs.find((o) => o.id === ctx.params.orgId)
      if (!org) return void fail(ctx, 404, 'org.NOT_FOUND', `Organization not found: ${ctx.params.orgId}`)
      const row = ctx.db.memberships.find((m) => m.orgId === org.id && m.userId === ctx.params.userId)
      if (!row) return void fail(ctx, 404, 'org.NOT_A_MEMBER', `User ${ctx.params.userId} is not a member of org ${org.id}`)
      if (row.role === 'owner' && ctx.db.memberships.filter((m) => m.orgId === org.id && m.role === 'owner').length <= 1) {
        fail(ctx, 400, 'org.LAST_OWNER', 'Cannot remove the last owner of an organization')
        return
      }
      ctx.db.memberships = ctx.db.memberships.filter((m) => !(m.orgId === org.id && m.userId === ctx.params.userId))
      ok(ctx, 200, { removed: true })
    },
  },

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
        scopes: Array.isArray(b.scopes) ? (b.scopes as unknown[]).map(String) : ['inference'],
        createdAt: isoNow(ctx.db.now),
      }
      ctx.db.apiKeys.push(row)
      // Backend shape exactly: {key, keyId, keyPrefix} — plaintext shown once.
      ok(ctx, 201, { key: row.key, keyId: row.id, keyPrefix: row.prefix })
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
      ok(ctx, 200, { marked })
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
      ok(ctx, 200, { archived: true })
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
