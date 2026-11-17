// Audit contract test — the mock's GET /audit/entries must answer like the
// mounted SaasKit module (@saaskit/module-audit 2.2.0): the same envelope, the
// same filters (the 'family.*' prefix form), the same keyset cursor, and the
// same `total` semantics — the count INCLUDES the cursor condition, so it
// shrinks page by page and is only meaningful on the first page.

import { beforeEach, describe, expect, it } from 'vitest'
import { peelEnvelope } from '../src/lib/transport'
import { callAsync, makeDb, demoCookie, ORG, errorCode } from './testkit'
import type { Db } from './rows'

let db: Db
let cookie: Record<string, string>

beforeEach(async () => {
  db = makeDb().db
  cookie = await demoCookie(db)
})

type Entry = {
  id: string
  action: string
  actorId: string
  resourceType: string | null
  resourceId: string | null
  createdAt: string
}
type Page = { entries: Entry[]; total?: number; nextCursor: string | null }

async function page(query = ''): Promise<Page> {
  const { res } = await callAsync(db, 'GET', `/audit/entries?orgId=${ORG}${query}`, { cookie })
  expect(res.statusCode).toBe(200)
  return peelEnvelope<Page>(res.json())
}

describe('mock GET /audit/entries', () => {
  it('is org-scoped: no ?orgId= → 400, non-uuid orgId → 400 by shape, unknown uuid org → 403 (the guard fails closed)', async () => {
    const noOrg = await callAsync(db, 'GET', '/audit/entries', { cookie })
    expect(noOrg.res.statusCode).toBe(400)
    expect(errorCode(noOrg.res)).toBe('core.INVALID_ARGUMENT')

    // SHAPE FIRST, then membership (the backend's guard, src/modules/
    // org-guard/service.ts:131-142): an org id is a uuid column, so `org_nope`
    // names no org by construction and is refused as a malformed wire value —
    // it never reaches the membership query.
    const malformed = await callAsync(db, 'GET', '/audit/entries?orgId=org_nope', { cookie })
    expect(malformed.res.statusCode).toBe(400)
    expect(errorCode(malformed.res)).toBe('core.INVALID_ARGUMENT')

    // A UUID that simply names no org the caller belongs to has no membership
    // row — so an unknown org is 403, not 404 (fail closed).
    const unknown = await callAsync(db, 'GET', '/audit/entries?orgId=9e10f2a3-4b5c-4d6e-8f70-a1b2c3d4e5f6', { cookie })
    expect(unknown.res.statusCode).toBe(403)
    expect(errorCode(unknown.res)).toBe('org.NOT_A_MEMBER')
  })

  it('needs a session — the route mounts the org membership gate', async () => {
    const { res } = await callAsync(db, 'GET', `/audit/entries?orgId=${ORG}`)
    expect(res.statusCode).toBe(401)
    expect(errorCode(res)).toBe('auth.UNAUTHENTICATED')
  })

  it('is invisible to a non-member — 403 org.NOT_A_MEMBER, never an empty ledger', async () => {
    // The seed's second org (the referral inviter) has no membership row for
    // the demo user — the org exists, so the guard is what hides it. The
    // backend's guard answers 403 (org-guard/service.ts), so the mock does too.
    const other = 'f47ac10b-58cc-4372-a567-0e02b2c3d479'
    const { res } = await callAsync(db, 'GET', `/audit/entries?orgId=${other}`, { cookie })
    expect(res.statusCode).toBe(403)
    expect(errorCode(res)).toBe('org.NOT_A_MEMBER')
  })

  it('peels to {entries,total,nextCursor} and sorts newest first', async () => {
    const p = await page()
    expect(p.entries.length).toBeGreaterThan(0)
    expect(p.total).toBe(p.entries.length)
    expect(p.nextCursor).toBeNull()
    const ids = p.entries.map((e) => e.id)
    expect([...ids].sort().reverse()).toEqual(ids)
  })

  it("action takes the 'family.*' prefix form", async () => {
    const p = await page('&action=member.*')
    expect(p.entries.length).toBeGreaterThan(0)
    for (const e of p.entries) expect(e.action.startsWith('member.')).toBe(true)
  })

  it('action also takes an exact match', async () => {
    const p = await page('&action=member.added')
    expect(p.entries).toHaveLength(1)
    expect(p.entries[0]!.action).toBe('member.added')
  })

  it('filters by resource family and by actor', async () => {
    const byType = await page('&resourceType=member')
    expect(byType.entries.length).toBeGreaterThan(0)
    for (const e of byType.entries) expect(e.resourceType).toBe('member')

    const anon = await page('&actorId=anonymous')
    expect(anon.entries).toHaveLength(1)
    expect(anon.entries[0]!.actorId).toBe('anonymous')
  })

  it('filters by the exact resource id', async () => {
    const all = await page('&resourceType=member')
    const target = all.entries.find((e) => e.resourceId !== null)!
    expect(target.resourceId).not.toBeNull()

    const p = await page(`&resourceType=member&resourceId=${encodeURIComponent(target.resourceId!)}`)
    expect(p.entries).toHaveLength(1)
    expect(p.entries[0]!.resourceId).toBe(target.resourceId)
  })

  it('order=asc walks the keyset upward', async () => {
    const first = await page('&limit=2&order=asc')
    expect(first.entries).toHaveLength(2)
    const ids = first.entries.map((e) => e.id)
    expect([...ids].sort()).toEqual(ids)

    const second = await page(`&limit=2&order=asc&cursor=${encodeURIComponent(first.nextCursor!)}`)
    expect(second.entries).toHaveLength(2)
    // The asc cursor moves UP: every id is strictly greater than the cursor.
    for (const e of second.entries) expect(e.id > first.nextCursor!).toBe(true)
  })

  it('walks the keyset — the next page starts after the cursor and never repeats a row', async () => {
    const first = await page('&limit=2')
    expect(first.entries).toHaveLength(2)
    expect(first.nextCursor).toBe(first.entries[1]!.id)

    const second = await page(`&limit=2&cursor=${encodeURIComponent(first.nextCursor!)}`)
    expect(second.entries).toHaveLength(2)
    const firstIds = new Set(first.entries.map((e) => e.id))
    for (const e of second.entries) expect(firstIds.has(e.id)).toBe(false)
  })

  it('total counts WITH the cursor condition — it shrinks page by page', async () => {
    const first = await page('&limit=2')
    const second = await page(`&limit=2&cursor=${encodeURIComponent(first.nextCursor!)}`)
    expect(second.total).toBeLessThan(first.total!)
  })

  it('filters the time range with after/before', async () => {
    const all = await page()
    const oldest = all.entries[all.entries.length - 1]!.createdAt
    const p = await page(`&after=${encodeURIComponent(oldest)}`)
    expect(p.entries.length).toBeGreaterThan(0)
    for (const e of p.entries) expect(e.createdAt >= oldest).toBe(true)

    const newest = all.entries[0]!.createdAt
    const q = await page(`&before=${encodeURIComponent(newest)}`)
    expect(q.entries.length).toBeGreaterThan(0)
    for (const e of q.entries) expect(e.createdAt <= newest).toBe(true)
  })

  it('reads after/before as INSTANTS — an offset timestamp is not a string compare', async () => {
    const all = await page()
    const newest = all.entries[0]!.createdAt
    // The same instant written with a +08:00 offset. A lexicographic compare
    // would read '2026-10-01T08:00:00+08:00' as LATER than any 'Z' instant
    // and drop rows the backend keeps.
    const asOffset = new Date(newest).toISOString().replace('Z', '+00:00')
    const p = await page(`&before=${encodeURIComponent(asOffset)}`)
    expect(p.entries.length).toBeGreaterThan(0)
    for (const e of p.entries) expect(Date.parse(e.createdAt) <= Date.parse(newest)).toBe(true)
  })
})
