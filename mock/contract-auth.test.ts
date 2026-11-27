// Contract tests (auth/org slice — split from contract.test.ts, #37): every mock
// response must survive the frontend's own standard envelope peel (the exact
// function apiFetch runs), then yield the documented key the matching resource
// fetcher digs — the shape console pages consume.

import { beforeEach, describe, expect, it } from 'vitest'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { peelEnvelope } from '../src/lib/transport'
import { callAsync, makeDb, demoCookie, DEMO, ORG, FakeRes, dig } from './testkit'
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
    // No `prefix` alias — the mock must not paper over a shape the console
    // got wrong against the real backend.
    expect(keys[0]).not.toHaveProperty('prefix')
    expect(keys[0]).toHaveProperty('lastUsedAt')
    expect(keys[0]).toHaveProperty('revokedAt')
  })

  it('POST /api-keys answers exactly {key,keyId,keyPrefix} — plaintext sk_… once (ApiKeys.tsx stores data.key)', async () => {
    const { res } = await callAsync(db, 'POST', `/api-keys?orgId=${ORG}`, { cookie, body: { name: 'ci-key' } })
    expect(res.statusCode).toBe(201)
    // apiFetch peels {success,data} → the flat object passes through.
    const data = peelEnvelope<{ key: string; keyId: string; keyPrefix: string }>(res.json())
    // gh #78: the mock mints the backend's own shape — `sk_` prefix, keyPrefix = the
    // first 8 chars — so a console that hardcodes a prefix fails here, not in prod.
    expect(data.key.startsWith('sk_')).toBe(true)
    expect(data.keyPrefix).toBe(data.key.slice(0, 8))
    expect(data.keyId).toBeTruthy()
    expect(Object.keys(data).sort()).toEqual(['key', 'keyId', 'keyPrefix'])
  })

  it('org-scoped calls without ?orgId= → 400 core.INVALID_ARGUMENT', async () => {
    const { res } = await callAsync(db, 'GET', '/models', { cookie })
    expect(res.statusCode).toBe(400)
    expect((res.json() as { error: { code: string } }).error.code).toBe('core.INVALID_ARGUMENT')
  })
})

describe('org isolation', () => {
  it('claiming an org you do not belong to is 403 org.NOT_A_MEMBER (the backend org-guard)', async () => {
    // create a second user+org
    const reg = await callAsync(db, 'POST', '/auth/register', { body: { email: 'other@example.com', password: 'Password1!', name: 'Other' } })
    const otherCookie = { session: /session=([^;]+)/.exec(reg.res.header('set-cookie') ?? '')?.[1] ?? '' }
    const { res: orgsRes } = await callAsync(db, 'GET', '/orgs', { cookie: otherCookie })
    const otherOrg = dig<{ id: string }[]>(orgsRes.json(), 'orgs')[0]!.id

    // The demo session is not a member of that org → the guard refuses the
    // claim with 403 (fail closed). It never reaches the resource, so no row
    // of that org leaks.
    const { res } = await callAsync(db, 'GET', `/models/mdl_qwentest000000000000000?orgId=${otherOrg}`, { cookie })
    expect(res.statusCode).toBe(403)
    expect((res.json() as { error: { code: string } }).error.code).toBe('org.NOT_A_MEMBER')
  })

  it('a row of another org, read inside an org you DO belong to, is 404 (no existence leak)', async () => {
    // The demo session claims its OWN org, but names a model id that is not in
    // it: the membership gate passes, the resource filter answers 404 — the
    // same code a missing model gets.
    const { res } = await callAsync(db, 'GET', `/models/mdl_notintheart0000000000?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(404)
    expect((res.json() as { error: { code: string } }).error.code).toBe('model-registry.MODEL_NOT_FOUND')
  })

  it('path-scoped org routes carry the SAME gate — the org-guard resolves the org from the PATH', async () => {
    // create a second user+org
    const reg = await callAsync(db, 'POST', '/auth/register', { body: { email: 'other@example.com', password: 'Password1!', name: 'Other' } })
    const otherCookie = { session: /session=([^;]+)/.exec(reg.res.header('set-cookie') ?? '')?.[1] ?? '' }
    const { res: orgsRes } = await callAsync(db, 'GET', '/orgs', { cookie: otherCookie })
    const otherOrg = dig<{ id: string }[]>(orgsRes.json(), 'orgs')[0]!.id

    // the outsider is refused BEFORE the org is read — no member list, no org
    // summary, no member row leaks
    for (const path of [`/orgs/${otherOrg}`, `/orgs/${otherOrg}/members`]) {
      const { res } = await callAsync(db, 'GET', path, { cookie })
      expect(res.statusCode, path).toBe(403)
      expect((res.json() as { error: { code: string } }).error.code, path).toBe('org.NOT_A_MEMBER')
    }
    // the mutations carry the same gate
    const { res: invited } = await callAsync(db, 'POST', `/orgs/${otherOrg}/members`, {
      cookie,
      body: { userId: 'usr_test000000000000000000' },
    })
    expect(invited.statusCode).toBe(403)
    expect((invited.json() as { error: { code: string } }).error.code).toBe('org.NOT_A_MEMBER')
  })

  it('an UNKNOWN orgId on a path-scoped route is 403 too (fail closed — no membership row)', async () => {
    // uuid-shaped so it clears the guard's SHAPE admission and reaches the
    // membership query, where it fails closed exactly like the backend.
    const { res } = await callAsync(db, 'GET', '/orgs/9e10f2a3-4b5c-4d6e-8f70-a1b2c3d4e5f6/members', { cookie })
    expect(res.statusCode).toBe(403)
    expect((res.json() as { error: { code: string } }).error.code).toBe('org.NOT_A_MEMBER')
  })

  it('a non-uuid orgId on a path-scoped route is 400 before the membership query', async () => {
    // The org id is a uuid column: `org_nosuchorg…` cannot name an org, and the
    // guard's shape admission (src/modules/org-guard/service.ts:131-138) says
    // so with the boundary's own verdict — even though the same caller would
    // have been told 403 a uuid-shaped unknown id.
    const { res } = await callAsync(db, 'GET', '/orgs/org_nosuchorg00000000000/members', { cookie })
    expect(res.statusCode).toBe(400)
    expect((res.json() as { error: { code: string } }).error.code).toBe('core.INVALID_ARGUMENT')
  })

  it('a MEMBER still reads its own org and its own member list', async () => {
    const { res } = await callAsync(db, 'GET', `/orgs/${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const { res: list } = await callAsync(db, 'GET', `/orgs/${ORG}/members`, { cookie })
    expect(list.statusCode).toBe(200)
    expect(dig<unknown[]>(list.json(), 'members').length).toBeGreaterThan(0)
  })
})

describe('session enforcement (mock middleware — dogfood #5)', () => {
  /** Drives the REAL middleware — testkit's call() builds ctx directly and
   *  would bypass the gate. The fake req is an empty async-iterable so
   *  readBody() terminates on the POST legs. */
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
    // /v1/* is public at the gate — the gateway enforces its own Bearer sk-*
    // auth and answers in its own dialect (SaasKit envelope, api-keys.* code).
    const gw = await mwCall(db, 'POST', '/api/v1/chat/completions')
    expect(gw.res.statusCode).toBe(401)
    expect((gw.res.json() as { error?: { code?: string } }).error?.code).toBe('api-keys.KEY_MISSING')
  })
})
