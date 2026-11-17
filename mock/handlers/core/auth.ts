// System probes + auth (SaasKit @saaskit/module-auth): register/login, phone
// OTP, refresh/logout/me + session helpers. Split from handlers/core.ts (#37).

import { fail, ok, json, setSessionCookie, clearSessionCookie, type Ctx, type Route } from '../../router'
import { newId, newOrgId, isoNow } from '../../db'
import type { UserRow } from '../../rows'
import { bodyObject, requireFields, slugify } from '../util'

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
export function normalizeMockPhone(raw: string): string {
  return raw.startsWith('+') ? raw : raw.length === 11 && raw.startsWith('1') ? `+86${raw}` : raw
}

/** Consume a stored OTP (mirrors verifyPhoneCode: expiry → 410,
 *  mismatch increments attempts → 401, match consumes → true). */
export function consumePhoneOtp(ctx: Ctx, rawPhone: string, code: string): boolean {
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
export function withPhone(u: UserRow): Record<string, unknown> {
  return { ...publicUser(u), phone: u.phone ?? null, phoneVerified: true }
}

export const coreAuthRoutes: Route[] = [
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
      ctx.db.orgs.push({ id: newOrgId(), name: orgName, slug: slugify(orgName), createdAt: isoNow(ctx.db.now) })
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
      ctx.db.orgs.push({ id: newOrgId(), name: orgName, slug: slugify(orgName), createdAt: isoNow(ctx.db.now) })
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
]
