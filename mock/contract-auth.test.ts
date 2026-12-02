import { beforeEach, describe, expect, it } from 'vitest'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { peelEnvelope } from '../src/lib/transport'
import { callAsync, makeDb, demoCookie, sessionCookie, DEMO, ORG, FakeRes, dig, errorCode } from './testkit'
import { createMockMiddleware } from './server'
import type { Db } from './rows'

let db: Db
let cookie: Record<string, string>

beforeEach(async () => {
  db = makeDb().db
  cookie = await demoCookie(db)
})

describe('system & auth', () => {
  it('GET /ready is a bare {status:"ok"} object', async () => {
    const { res } = await callAsync(makeDb().db, 'GET', '/ready')
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ status: 'ok' })
  })

  it('POST /auth/login wraps {user} in the success envelope and sets the session cookie', async () => {
    const { res } = await callAsync(makeDb().db, 'POST', '/auth/login', {
      body: { email: DEMO.email, password: DEMO.password },
    })
    expect(res.statusCode).toBe(200)
    const raw = res.json() as { success: boolean; data: { user: { email: string } } }
    expect(raw.success).toBe(true)
    expect(peelEnvelope<{ user: { email: string } }>(raw).user.email).toBe(DEMO.email)
    expect(res.header('set-cookie')).toContain('HttpOnly')
  })

  it('bad credentials → 401 auth.INVALID_CREDENTIALS in the error envelope', async () => {
    const { res } = await callAsync(makeDb().db, 'POST', '/auth/login', { body: { email: DEMO.email, password: 'nope-nope' } })
    expect(res.statusCode).toBe(401)
    const raw = res.json() as { success: boolean; error: { code: string } }
    expect(raw.success).toBe(false)
    expect(raw.error.code).toBe('auth.INVALID_CREDENTIALS')
  })

  it('register → 201 + session cookie + personal org', async () => {
    const { res } = await callAsync(db, 'POST', '/auth/register', {
      body: { email: 'new@example.com', password: 'Password1!', name: 'New User' },
    })
    expect(res.statusCode).toBe(201)
    expect(res.header('set-cookie')).toContain('session=')
    const regCookie = { session: /session=([^;]+)/.exec(res.header('set-cookie') ?? '')?.[1] ?? '' }
    const { res: orgsRes } = await callAsync(db, 'GET', '/orgs', { cookie: regCookie })
    const orgs = dig<{ name: string }[]>(orgsRes.json(), 'orgs')
    expect(orgs.length).toBeGreaterThan(0)
  })

  it('GET /auth/me without session → 401 (frontend then redirects to login)', async () => {
    const { res } = await callAsync(makeDb().db, 'GET', '/auth/me')
    expect(res.statusCode).toBe(401)
  })
})

describe('orgs & api keys', () => {
  it('GET /orgs wraps {orgs} — fetcher digs Org[] with role', async () => {
    const { res } = await callAsync(db, 'GET', '/orgs', { cookie })
    const orgs = dig<{ id: string; name: string; role?: string }[]>(res.json(), 'orgs')
    expect(orgs.map((o) => o.name)).toContain('acme')
  })

  it('api key list rows carry only keyPrefix (backend wire — the console type reads keyPrefix)', async () => {
    const { res } = await callAsync(db, 'GET', `/api-keys?orgId=${ORG}`, { cookie })
    const keys = dig<{ prefix?: string; keyPrefix?: string; lastUsedAt?: string | null; revokedAt?: string | null; name: string }[]>(res.json(), 'keys')
    expect(keys.length).toBeGreaterThan(0)
    expect(keys[0]!.keyPrefix).toBeTruthy()
    expect(keys[0]).not.toHaveProperty('prefix')
    expect(keys[0]).toHaveProperty('lastUsedAt')
    expect(keys[0]).toHaveProperty('revokedAt')
  })

  it('POST /api-keys answers exactly {key,keyId,keyPrefix} — plaintext sk_… once (ApiKeys.tsx stores data.key)', async () => {
    const { res } = await callAsync(db, 'POST', `/api-keys?orgId=${ORG}`, { cookie, body: { name: 'ci-key' } })
    expect(res.statusCode).toBe(201)
      const data = peelEnvelope<{ key: string; keyId: string; keyPrefix: string }>(res.json())
    expect(data.key.startsWith('sk_')).toBe(true)
    expect(data.keyPrefix).toBe(data.key.slice(0, 8))
    expect(data.keyId).toBeTruthy()
    expect(Object.keys(data).sort()).toEqual(['key', 'keyId', 'keyPrefix'])
  })

  it('POST /api-keys/{keyId}/rotate answers exactly {key,keyId,keyPrefix,oldKeyId} and retires the old row', async () => {
    const created = await callAsync(db, 'POST', `/api-keys?orgId=${ORG}`, { cookie, body: { name: 'rotate-me' } })
    const made = peelEnvelope<{ key: string; keyId: string; keyPrefix: string }>(created.res.json())
    const { res } = await callAsync(db, 'POST', `/api-keys/${made.keyId}/rotate?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(201)
    const data = peelEnvelope<{ key: string; keyId: string; keyPrefix: string; oldKeyId: string }>(res.json())
    expect(Object.keys(data).sort()).toEqual(['key', 'keyId', 'keyPrefix', 'oldKeyId'])
    expect(data.oldKeyId).toBe(made.keyId)
    expect(data.key).not.toBe(made.key)
    expect(data.keyPrefix).toBe(data.key.slice(0, 8))
    const { res: listRes } = await callAsync(db, 'GET', `/api-keys?orgId=${ORG}`, { cookie })
    const keys = dig<{ id: string; name: string }[]>(listRes.json(), 'keys')
    expect(keys.find((k) => k.id === made.keyId)).toBeUndefined()
    expect(keys.find((k) => k.id === data.keyId)?.name).toBe('rotate-me')
  })

  it('org-scoped calls without ?orgId= → 400 core.INVALID_ARGUMENT', async () => {
    const { res } = await callAsync(db, 'GET', '/models', { cookie })
    expect(res.statusCode).toBe(400)
    expect((res.json() as { error: { code: string } }).error.code).toBe('core.INVALID_ARGUMENT')
  })
})

describe('org isolation', () => {
  it('claiming an org you do not belong to is 403 org.NOT_A_MEMBER (the backend org-guard)', async () => {
    const reg = await callAsync(db, 'POST', '/auth/register', { body: { email: 'other@example.com', password: 'Password1!', name: 'Other' } })
    const otherCookie = { session: /session=([^;]+)/.exec(reg.res.header('set-cookie') ?? '')?.[1] ?? '' }
    const { res: orgsRes } = await callAsync(db, 'GET', '/orgs', { cookie: otherCookie })
    const otherOrg = dig<{ id: string }[]>(orgsRes.json(), 'orgs')[0]!.id

    const { res } = await callAsync(db, 'GET', `/models/mdl_qwentest000000000000000?orgId=${otherOrg}`, { cookie })
    expect(res.statusCode).toBe(403)
    expect((res.json() as { error: { code: string } }).error.code).toBe('org.NOT_A_MEMBER')
  })

  it('a row of another org, read inside an org you DO belong to, is 404 (no existence leak)', async () => {
    const { res } = await callAsync(db, 'GET', `/models/mdl_notintheart0000000000?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(404)
    expect((res.json() as { error: { code: string } }).error.code).toBe('model-registry.MODEL_NOT_FOUND')
  })

  it('path-scoped org routes carry the SAME gate — the org-guard resolves the org from the PATH', async () => {
    const reg = await callAsync(db, 'POST', '/auth/register', { body: { email: 'other@example.com', password: 'Password1!', name: 'Other' } })
    const otherCookie = { session: /session=([^;]+)/.exec(reg.res.header('set-cookie') ?? '')?.[1] ?? '' }
    const { res: orgsRes } = await callAsync(db, 'GET', '/orgs', { cookie: otherCookie })
    const otherOrg = dig<{ id: string }[]>(orgsRes.json(), 'orgs')[0]!.id

    for (const path of [`/orgs/${otherOrg}`, `/orgs/${otherOrg}/members`]) {
      const { res } = await callAsync(db, 'GET', path, { cookie })
      expect(res.statusCode, path).toBe(403)
      expect((res.json() as { error: { code: string } }).error.code, path).toBe('org.NOT_A_MEMBER')
    }
      const { res: invited } = await callAsync(db, 'POST', `/orgs/${otherOrg}/members`, {
      cookie,
      body: { userId: 'usr_test000000000000000000' },
    })
    expect(invited.statusCode).toBe(403)
    expect((invited.json() as { error: { code: string } }).error.code).toBe('org.NOT_A_MEMBER')
  })

  it('an UNKNOWN orgId on a path-scoped route is 403 too (fail closed — no membership row)', async () => {
    const { res } = await callAsync(db, 'GET', '/orgs/9e10f2a3-4b5c-4d6e-8f70-a1b2c3d4e5f6/members', { cookie })
    expect(res.statusCode).toBe(403)
    expect((res.json() as { error: { code: string } }).error.code).toBe('org.NOT_A_MEMBER')
  })

  it('a non-uuid orgId on a path-scoped route is 400 before the membership query', async () => {
    const { res } = await callAsync(db, 'GET', '/orgs/org_nosuchorg00000000000/members', { cookie })
    expect(res.statusCode).toBe(400)
    expect((res.json() as { error: { code: string } }).error.code).toBe('core.INVALID_ARGUMENT')
  })

  it('a MEMBER still reads its own org and its own member list', async () => {
    const memberCookie = sessionCookie(db, 'usr_member000000000000000')
    const { res } = await callAsync(db, 'GET', `/orgs/${ORG}`, { cookie: memberCookie })
    expect(res.statusCode).toBe(200)
    const { res: list } = await callAsync(db, 'GET', `/orgs/${ORG}/members`, { cookie: memberCookie })
    expect(list.statusCode).toBe(200)
    expect(dig<unknown[]>(list.json(), 'members').length).toBeGreaterThan(0)
  })
})

describe('org member mutation authorization (requireOrgAdmin — direct handler)', () => {
  const MEMBER_ID = 'usr_member000000000000000'
  const INVITEE_ID = 'usr_invitee00000000000000'

  function seedInvitee() {
    db.users.push({
      id: INVITEE_ID,
      email: 'bob@example.com',
      name: 'Bob Invitee',
      password: DEMO.password,
      createdAt: new Date(db.now()).toISOString(),
    })
  }

  it('rejects unauthenticated member mutations with 401 auth.UNAUTHENTICATED and no state change', async () => {
    seedInvitee()
    const before = structuredClone(db.memberships)

    const post = await callAsync(db, 'POST', `/orgs/${ORG}/members`, { body: { userId: INVITEE_ID, role: 'member' } })
    expect(post.res.statusCode).toBe(401)
    expect(errorCode(post.res)).toBe('auth.UNAUTHENTICATED')

    const patch = await callAsync(db, 'PATCH', `/orgs/${ORG}/members/${MEMBER_ID}`, { body: { role: 'admin' } })
    expect(patch.res.statusCode).toBe(401)
    expect(errorCode(patch.res)).toBe('auth.UNAUTHENTICATED')

    const del = await callAsync(db, 'DELETE', `/orgs/${ORG}/members/${MEMBER_ID}`)
    expect(del.res.statusCode).toBe(401)
    expect(errorCode(del.res)).toBe('auth.UNAUTHENTICATED')

    expect(db.memberships).toEqual(before)
  })

  it('rejects non-member callers with 403 org.NOT_A_MEMBER before admin or target checks', async () => {
    seedInvitee()
    const outsiderCookie = sessionCookie(db, INVITEE_ID)
    const before = structuredClone(db.memberships)

    const post = await callAsync(db, 'POST', `/orgs/${ORG}/members`, {
      cookie: outsiderCookie,
      body: { userId: 'usr_nonexistent0000000000', role: 'member' },
    })
    expect(post.res.statusCode).toBe(403)
    expect(errorCode(post.res)).toBe('org.NOT_A_MEMBER')

    const patch = await callAsync(db, 'PATCH', `/orgs/${ORG}/members/${MEMBER_ID}`, {
      cookie: outsiderCookie,
      body: { role: 'admin' },
    })
    expect(patch.res.statusCode).toBe(403)
    expect(errorCode(patch.res)).toBe('org.NOT_A_MEMBER')

    const del = await callAsync(db, 'DELETE', `/orgs/${ORG}/members/${MEMBER_ID}`, { cookie: outsiderCookie })
    expect(del.res.statusCode).toBe(403)
    expect(errorCode(del.res)).toBe('org.NOT_A_MEMBER')

    expect(db.memberships).toEqual(before)
  })

  it('rejects ordinary members on POST/PATCH/DELETE with 403 org.INSUFFICIENT_ROLE and leaves state untouched', async () => {
    seedInvitee()
    const memberCookie = sessionCookie(db, MEMBER_ID)
    const before = structuredClone(db.memberships)

    const post = await callAsync(db, 'POST', `/orgs/${ORG}/members`, {
      cookie: memberCookie,
      body: { userId: INVITEE_ID, role: 'member' },
    })
    expect(post.res.statusCode).toBe(403)
    expect(errorCode(post.res)).toBe('org.INSUFFICIENT_ROLE')

    const patch = await callAsync(db, 'PATCH', `/orgs/${ORG}/members/${MEMBER_ID}`, {
      cookie: memberCookie,
      body: { role: 'admin' },
    })
    expect(patch.res.statusCode).toBe(403)
    expect(errorCode(patch.res)).toBe('org.INSUFFICIENT_ROLE')

    const del = await callAsync(db, 'DELETE', `/orgs/${ORG}/members/${DEMO.userId}`, {
      cookie: memberCookie,
    })
    expect(del.res.statusCode).toBe(403)
    expect(errorCode(del.res)).toBe('org.INSUFFICIENT_ROLE')

    expect(db.memberships).toEqual(before)
  })

  it('rejects admin role escalation and peer/owner mutations with 403 org.INSUFFICIENT_ROLE and no state change', async () => {
    seedInvitee()
    const promoted = await callAsync(db, 'PATCH', `/orgs/${ORG}/members/${MEMBER_ID}`, {
      cookie,
      body: { role: 'admin' },
    })
    expect(promoted.res.statusCode).toBe(200)
    const peer = await callAsync(db, 'POST', `/orgs/${ORG}/members`, {
      cookie,
      body: { userId: INVITEE_ID, role: 'admin' },
    })
    expect(peer.res.statusCode).toBe(201)

    const adminCookie = sessionCookie(db, MEMBER_ID)
    const before = structuredClone(db.memberships)
    const grantOwner = await callAsync(db, 'POST', `/orgs/${ORG}/members`, {
      cookie: adminCookie,
      body: { userId: 'usr_missing00000000000000', role: 'owner' },
    })
    expect(grantOwner.res.statusCode).toBe(403)
    expect(errorCode(grantOwner.res)).toBe('org.INSUFFICIENT_ROLE')

    const patchPeer = await callAsync(db, 'PATCH', `/orgs/${ORG}/members/${INVITEE_ID}`, {
      cookie: adminCookie,
      body: { role: 'member' },
    })
    expect(patchPeer.res.statusCode).toBe(403)
    expect(errorCode(patchPeer.res)).toBe('org.INSUFFICIENT_ROLE')

    const deletePeer = await callAsync(db, 'DELETE', `/orgs/${ORG}/members/${INVITEE_ID}`, { cookie: adminCookie })
    expect(deletePeer.res.statusCode).toBe(403)
    expect(errorCode(deletePeer.res)).toBe('org.INSUFFICIENT_ROLE')

    const patchOwner = await callAsync(db, 'PATCH', `/orgs/${ORG}/members/${DEMO.userId}`, {
      cookie: adminCookie,
      body: { role: 'admin' },
    })
    expect(patchOwner.res.statusCode).toBe(403)
    expect(errorCode(patchOwner.res)).toBe('org.INSUFFICIENT_ROLE')

    const deleteOwner = await callAsync(db, 'DELETE', `/orgs/${ORG}/members/${DEMO.userId}`, { cookie: adminCookie })
    expect(deleteOwner.res.statusCode).toBe(403)
    expect(errorCode(deleteOwner.res)).toBe('org.INSUFFICIENT_ROLE')
    expect(db.memberships).toEqual(before)
  })

  it('allows owner and admin mutations and preserves target-404 / duplicate-409 / last-owner-400 ordering', async () => {
    seedInvitee()

    const missingUser = await callAsync(db, 'POST', `/orgs/${ORG}/members`, {
      cookie,
      body: { userId: 'usr_missing00000000000000', role: 'member' },
    })
    expect(missingUser.res.statusCode).toBe(404)
    expect(errorCode(missingUser.res)).toBe('org.USER_NOT_FOUND')

    const duplicate = await callAsync(db, 'POST', `/orgs/${ORG}/members`, {
      cookie,
      body: { userId: MEMBER_ID, role: 'member' },
    })
    expect(duplicate.res.statusCode).toBe(409)
    expect(errorCode(duplicate.res)).toBe('org.ALREADY_MEMBER')

    const patchMissing = await callAsync(db, 'PATCH', `/orgs/${ORG}/members/${INVITEE_ID}`, {
      cookie,
      body: { role: 'admin' },
    })
    expect(patchMissing.res.statusCode).toBe(404)
    expect(errorCode(patchMissing.res)).toBe('org.NOT_A_MEMBER')

    const demoteLastOwner = await callAsync(db, 'PATCH', `/orgs/${ORG}/members/${DEMO.userId}`, {
      cookie,
      body: { role: 'admin' },
    })
    expect(demoteLastOwner.res.statusCode).toBe(400)
    expect(errorCode(demoteLastOwner.res)).toBe('org.LAST_OWNER')

    const delMissing = await callAsync(db, 'DELETE', `/orgs/${ORG}/members/${INVITEE_ID}`, { cookie })
    expect(delMissing.res.statusCode).toBe(404)
    expect(errorCode(delMissing.res)).toBe('org.NOT_A_MEMBER')

    const delLastOwner = await callAsync(db, 'DELETE', `/orgs/${ORG}/members/${DEMO.userId}`, { cookie })
    expect(delLastOwner.res.statusCode).toBe(400)
    expect(errorCode(delLastOwner.res)).toBe('org.LAST_OWNER')

    const promote = await callAsync(db, 'PATCH', `/orgs/${ORG}/members/${MEMBER_ID}`, {
      cookie,
      body: { role: 'admin' },
    })
    expect(promote.res.statusCode).toBe(200)
    expect(dig<{ role: string }>(promote.res.json(), 'member').role).toBe('admin')

    const adminCookie = sessionCookie(db, MEMBER_ID)
    const added = await callAsync(db, 'POST', `/orgs/${ORG}/members`, {
      cookie: adminCookie,
      body: { userId: INVITEE_ID, role: 'member' },
    })
    expect(added.res.statusCode).toBe(201)
    expect(dig<{ userId: string; role: string }>(added.res.json(), 'member')).toMatchObject({
      userId: INVITEE_ID,
      role: 'member',
    })

    const removed = await callAsync(db, 'DELETE', `/orgs/${ORG}/members/${INVITEE_ID}`, {
      cookie: adminCookie,
    })
    expect(removed.res.statusCode).toBe(200)
    expect(peelEnvelope<{ removed: boolean }>(removed.res.json()).removed).toBe(true)
    expect(db.memberships.some((m) => m.orgId === ORG && m.userId === INVITEE_ID)).toBe(false)

    const readded = await callAsync(db, 'POST', `/orgs/${ORG}/members`, {
      cookie: adminCookie,
      body: { userId: INVITEE_ID, role: 'member' },
    })
    expect(readded.res.statusCode).toBe(201)

    const updated = await callAsync(db, 'PATCH', `/orgs/${ORG}/members/${INVITEE_ID}`, {
      cookie: adminCookie,
      body: { role: 'admin' },
    })
    expect(updated.res.statusCode).toBe(200)
    expect(dig<{ role: string }>(updated.res.json(), 'member').role).toBe('admin')
  })
})

describe('session enforcement (mock middleware — dogfood #5)', () => {
  async function mwCall(db: Db, method: string, path: string, opts: { cookie?: Record<string, string> } = {}) {
    const res = new FakeRes()
    const headers: Record<string, string> = {}
    if (opts.cookie) headers.cookie = Object.entries(opts.cookie).map(([k, v]) => `${k}=${v}`).join('; ')
    const req = {
      method,
      url: path,
      headers,
      [Symbol.asyncIterator]: async function* () {},
    } as unknown as IncomingMessage
    const middleware = createMockMiddleware(db)
    try {
      let passthrough = false
      await middleware(req, res as unknown as ServerResponse, () => {
        passthrough = true
      })
      return { res, passthrough }
    } finally {
      middleware.stop()
    }
  }

  it('protected prefixes 401 auth.UNAUTHENTICATED without a session (real-backend parity)', async () => {
    for (const path of [`/api/models?orgId=${ORG}`, `/api/api-keys?orgId=${ORG}`, `/api/deployments?orgId=${ORG}`, `/api/balances?orgId=${ORG}`, '/api/orgs']) {
      const { res } = await mwCall(db, 'GET', path)
      expect(res.statusCode, path).toBe(401)
      expect(res.json()).toMatchObject({ success: false, error: { code: 'auth.UNAUTHENTICATED' } })
    }
  })

  it('the demo session passes, and the public carve-outs stay open', async () => {
    const models = await mwCall(db, 'GET', `/api/models?orgId=${ORG}`, { cookie })
    expect(models.res.statusCode).toBe(200)
    expect(models.passthrough).toBe(false)

    for (const path of ['/ready', '/health', '/api/announcements']) {
      const { res } = await mwCall(db, 'GET', path)
      expect(res.statusCode, path).toBe(200)
    }
    const gw = await mwCall(db, 'POST', '/api/v1/chat/completions')
    expect(gw.res.statusCode).toBe(401)
    expect((gw.res.json() as { error?: { code?: string } }).error?.code).toBe('api-keys.KEY_MISSING')
  })
})
