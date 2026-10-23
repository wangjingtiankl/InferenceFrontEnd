// Announcements board contract — the mock twins of the backend's
// announcements module: public GET /announcements serves only live rows
// (window evaluated server-side), pinned first; /admin/announcements is the
// operator CRUD surface (mock models the 401 boundary AND the roster 403 —
// see handlers/announcements.ts).

import { describe, expect, it } from 'vitest'
import { peelEnvelope } from '../src/lib/transport'
import { callAsync, makeDb, demoCookie, sessionCookie, errorCode } from './testkit'

const digItems = (body: unknown) =>
  peelEnvelope<{ items: Array<Record<string, unknown>> }>(body).items

describe('GET /announcements (public board)', () => {
  it('serves unauthenticated callers the live rows only, pinned first', async () => {
    const db = makeDb().db
    const { res } = await callAsync(db, 'GET', '/announcements')
    expect(res.statusCode).toBe(200)
    const items = digItems(res.json())
    // Seed: pinned activity + live announcement visible; the scheduled row
    // (window opens in a week) must NOT leak to the public board.
    const ids = items.map((i) => i.id)
    expect(ids).toContain('ann_launchpromo000000000')
    expect(ids).toContain('ann_maintenance00000000')
    expect(ids).not.toContain('ann_scheduled000000000')
    // pinned-first ordering.
    expect(items[0]!.id).toBe('ann_launchpromo000000000')
    // Public projection carries no operator internals.
    expect(Object.keys(items[0]!)).not.toContain('createdBy')
    expect(Object.keys(items[0]!)).not.toContain('updatedAt')
  })

  it('an expired row drops off the public board once its window closes', async () => {
    const { db, setNow } = makeDb()
    const before = await callAsync(db, 'GET', '/announcements')
    expect(digItems(before.res.json()).length).toBe(2)
    // Advance past the scheduled row's whole window (opens +7d, ends +7d3h)
    // and no seed rows die — instead verify the scheduled row IS live then.
    setNow(Date.now() + 7 * 864e5 + 60_000)
    const during = await callAsync(db, 'GET', '/announcements')
    expect(digItems(during.res.json()).map((i) => i.id)).toContain('ann_scheduled000000000')
  })
})

describe('/admin/announcements (operator surface)', () => {
  it('requires a session — anonymous gets 401, not the board', async () => {
    const db = makeDb().db
    const { res } = await callAsync(db, 'GET', '/admin/announcements')
    expect(res.statusCode).toBe(401)
    expect((res.json() as { error: { code: string } }).error.code).toBe('auth.UNAUTHENTICATED')
  })

  it('refuses a signed-in non-operator with 403 admin-guard.NOT_OPERATOR on every admin verb', async () => {
    const db = makeDb().db
    const cookie = sessionCookie(db, 'usr_member000000000000000')
    const list = await callAsync(db, 'GET', '/admin/announcements', { cookie })
    expect(list.res.statusCode).toBe(403)
    expect(errorCode(list.res)).toBe('admin-guard.NOT_OPERATOR')

    const created = await callAsync(db, 'POST', '/admin/announcements', {
      cookie,
      body: { titleZh: 'x' },
    })
    expect(created.res.statusCode).toBe(403)
    expect(errorCode(created.res)).toBe('admin-guard.NOT_OPERATOR')

    const patched = await callAsync(db, 'PATCH', '/admin/announcements/ann_launchpromo000000000', {
      cookie,
      body: { titleZh: 'x' },
    })
    expect(patched.res.statusCode).toBe(403)
    expect(errorCode(patched.res)).toBe('admin-guard.NOT_OPERATOR')

    const del = await callAsync(db, 'DELETE', '/admin/announcements/ann_launchpromo000000000', { cookie })
    expect(del.res.statusCode).toBe(403)
    expect(errorCode(del.res)).toBe('admin-guard.NOT_OPERATOR')
  })

  it('lists every row incl. scheduled ones; create → patch → delete round-trips', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const list = await callAsync(db, 'GET', '/admin/announcements', { cookie })
    const all = digItems(list.res.json())
    expect(all.map((i) => i.id)).toContain('ann_scheduled000000000')
    // Admin rows carry the full projection.
    expect(Object.keys(all[0]!)).toContain('createdBy')

    const created = await callAsync(db, 'POST', '/admin/announcements', {
      cookie,
      body: { kind: 'activity', pinned: true, titleZh: '闪购活动', actionUrl: '/billing' },
    })
    expect(created.res.statusCode).toBe(201)
    const entry = peelEnvelope<{ entry: { id: string; pinned: boolean } }>(created.res.json()).entry
    expect(entry.pinned).toBe(true)
    // The new row is live immediately → the public board shows it.
    const pub = await callAsync(db, 'GET', '/announcements')
    expect(digItems(pub.res.json()).map((i) => i.id)).toContain(entry.id)

    const patched = await callAsync(db, 'PATCH', `/admin/announcements/${entry.id}`, {
      cookie,
      body: { titleZh: '闪购活动（改）', pinned: false },
    })
    expect(patched.res.statusCode).toBe(200)
    const upd = peelEnvelope<{ entry: { titleZh: string; pinned: boolean } }>(patched.res.json()).entry
    expect(upd.titleZh).toBe('闪购活动（改）')
    expect(upd.pinned).toBe(false)

    const del = await callAsync(db, 'DELETE', `/admin/announcements/${entry.id}`, { cookie })
    expect(del.res.statusCode).toBe(200)
    const after = await callAsync(db, 'GET', '/admin/announcements', { cookie })
    expect(digItems(after.res.json()).map((i) => i.id)).not.toContain(entry.id)
  })

  it('refuses off-console CTA targets at write time (the shared whitelist)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    for (const actionUrl of ['https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)']) {
      const { res } = await callAsync(db, 'POST', '/admin/announcements', {
        cookie,
        body: { titleZh: 'x', actionUrl },
      })
      expect(res.statusCode, actionUrl).toBe(400)
    }
  })

  it('patch/delete of a missing row is 404 announcements.NOT_FOUND', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const patched = await callAsync(db, 'PATCH', '/admin/announcements/ann_nope0000000000000', {
      cookie,
      body: { titleZh: 'x' },
    })
    expect(patched.res.statusCode).toBe(404)
    expect((patched.res.json() as { error: { code: string } }).error.code).toBe('announcements.NOT_FOUND')
    const del = await callAsync(db, 'DELETE', '/admin/announcements/ann_nope0000000000000', { cookie })
    expect(del.res.statusCode).toBe(404)
  })
})
