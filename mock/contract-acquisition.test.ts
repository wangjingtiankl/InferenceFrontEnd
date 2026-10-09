// Contract tests (acquisition & notifications slice — split from
// contract.test.ts, #37): every mock response must survive the frontend's own
// standard envelope peel, then yield the documented key the matching resource
// fetcher digs.

import { describe, expect, it } from 'vitest'
import { peelEnvelope } from '../src/lib/transport'
import { callAsync, makeDb, demoCookie, ORG, dig } from './testkit'

describe('acquisition — deposit-gated referral (ADR-0042)', () => {
  const INVITER = 'f47ac10b-58cc-4372-a567-0e02b2c3d479' // seeded phantom org

  it('POST /acquisition/referral-bind binds once, then answers existing — a refusal is never a 5xx', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)

    const first = await callAsync(db, 'POST', `/acquisition/referral-bind?orgId=${ORG}`, {
      cookie,
      body: { code: INVITER, channel: 'referral', source: 'togence-blog' },
    })
    expect(first.res.statusCode).toBe(200)
    const bound = peelEnvelope<{ bound: boolean; inviterOrgId: string | null; reason: string }>(first.res.json())
    expect(bound).toMatchObject({ bound: true, inviterOrgId: INVITER, reason: 'bound' })
    expect(db.referralBindings[0]).toMatchObject({ orgId: ORG, inviterOrgId: INVITER, channel: 'referral', source: 'togence-blog' })
    // Binding moves no money — the grant ledger stays empty until a top-up.
    expect(db.creditGrants.length).toBe(0)

    // Idempotent: the second call is the recorded no-op, still a 200 decision.
    const again = await callAsync(db, 'POST', `/acquisition/referral-bind?orgId=${ORG}`, {
      cookie,
      body: { code: INVITER },
    })
    expect(again.res.statusCode).toBe(200)
    expect(peelEnvelope<{ bound: boolean; reason: string }>(again.res.json())).toMatchObject({ bound: false, reason: 'existing' })
    expect(db.referralBindings.length).toBe(1)

    // GET /acquisition/referral reports the bound inviter; the mock has no
    // top-up flow so the invitee reward row never opens.
    const state = await callAsync(db, 'GET', `/acquisition/referral?orgId=${ORG}`, { cookie })
    expect(state.res.statusCode).toBe(200)
    expect(
      peelEnvelope<{ inviterOrgId: string | null; reward: unknown; inviterRewardCount: number }>(state.res.json()),
    ).toEqual({ orgId: ORG, inviterOrgId: INVITER, reward: null, inviterRewardCount: 0 })
  })

  it('refusals are 200 decisions: self-referral and unknown inviter write nothing', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)

    // The demo org id is not a uuid, so seed a uuid-shaped org id by pushing
    // a row then pointing the org's own code at itself via a fresh binding
    // target: simplest self-referral is code === the ?orgId= itself — but
    // org_acme… isn't a uuid. Exercise the self path against the phantom
    // inviter instead: bind INVITER to INVITER.
    const self = await callAsync(db, 'POST', `/acquisition/referral-bind?orgId=${INVITER}`, {
      cookie,
      body: { code: INVITER },
    })
    expect(self.res.statusCode).toBe(200)
    expect(peelEnvelope<{ bound: boolean; reason: string }>(self.res.json())).toMatchObject({
      bound: false,
      reason: 'self_referral',
    })

    const unknown = await callAsync(db, 'POST', `/acquisition/referral-bind?orgId=${ORG}`, {
      cookie,
      body: { code: '11111111-2222-3333-4444-555555555555' },
    })
    expect(unknown.res.statusCode).toBe(200)
    expect(peelEnvelope<{ bound: boolean; reason: string }>(unknown.res.json())).toMatchObject({
      bound: false,
      reason: 'unknown_inviter',
    })
    expect(db.referralBindings.length).toBe(0)

    // A non-uuid code is a contract-level 400, not a refusal decision.
    const bad = await callAsync(db, 'POST', `/acquisition/referral-bind?orgId=${ORG}`, { cookie, body: { code: 'acme' } })
    expect(bad.res.statusCode).toBe(400)
    expect((bad.res.json() as { error: { code: string } }).error.code).toBe('core.INVALID_ARGUMENT')
  })

  it('POST /acquisition/referral-bind without ?orgId= is a 400 core.INVALID_ARGUMENT', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', '/acquisition/referral-bind', { cookie, body: { code: INVITER } })
    expect(res.statusCode).toBe(400)
    expect((res.json() as { error: { code: string } }).error.code).toBe('core.INVALID_ARGUMENT')
  })
})

describe('notifications inbox (hub §8.3)', () => {
  type InboxItem = { id: string; readAt: string | null; data: { actionUrl?: string } | null }
  const inbox = (body: unknown) =>
    peelEnvelope<{ inbox: InboxItem[]; nextCursor: string | null; unreadTotal: number }>(body)

  it('GET /notifications/inbox peels to {inbox, nextCursor, unreadTotal} — newest first, the action riding data.actionUrl', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/notifications/inbox?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const page = inbox(res.json())
    expect(page.inbox.length).toBe(3)
    expect(page.nextCursor).toBeNull()
    // unreadTotal = the org-wide unread badge count (2 unread in seed).
    expect(page.unreadTotal).toBe(2)
    // Newest first: the 2h-old milestone lands last.
    expect(page.inbox[2]!.id).toBe('ntf_billing00000000000000')
    // The reminder's call to action rides data.actionUrl verbatim (inApp.url is never served).
    const reminder = page.inbox.find((n) => n.id === 'ntf_poolreminder0000000')
    expect(reminder?.data?.actionUrl).toBe('/billing?topup=19.00')
  })

  it('status= filters the page; cursor walks the remainder', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)

    const unread = await callAsync(db, 'GET', `/notifications/inbox?orgId=${ORG}&status=unread`, { cookie })
    const unreadPage = inbox(unread.res.json())
    expect(unreadPage.inbox.length).toBe(2)
    expect(unreadPage.inbox.every((n) => n.readAt === null)).toBe(true)
    expect(unreadPage.unreadTotal).toBe(2)

    const read = await callAsync(db, 'GET', `/notifications/inbox?orgId=${ORG}&status=read`, { cookie })
    const readPage = inbox(read.res.json())
    expect(readPage.inbox.map((n) => n.id)).toEqual(['ntf_deploy000000000000000'])
    // status=read still reports the unread badge number — not a page statistic.
    expect(readPage.unreadTotal).toBe(2)

    const page1 = await callAsync(db, 'GET', `/notifications/inbox?orgId=${ORG}&limit=2`, { cookie })
    const p1 = inbox(page1.res.json())
    expect(p1.inbox.length).toBe(2)
    expect(p1.nextCursor).toBe(p1.inbox[1]!.id)
    const page2 = await callAsync(db, 'GET', `/notifications/inbox?orgId=${ORG}&limit=2&cursor=${p1.nextCursor}`, { cookie })
    const p2 = inbox(page2.res.json())
    expect(p2.inbox.map((n) => n.id)).toEqual(['ntf_billing00000000000000'])
    expect(p2.nextCursor).toBeNull()
  })

  it('POST /notifications/inbox/:id/read is idempotent; a foreign id is a 404', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)

    const mark = await callAsync(db, 'POST', `/notifications/inbox/ntf_poolreminder0000000/read?orgId=${ORG}`, { cookie })
    expect(mark.res.statusCode).toBe(200)
    expect(peelEnvelope<{ read: boolean }>(mark.res.json())).toEqual({ read: true })

    const again = await callAsync(db, 'POST', `/notifications/inbox/ntf_poolreminder0000000/read?orgId=${ORG}`, { cookie })
    expect(again.res.statusCode).toBe(200)

    const unread = await callAsync(db, 'GET', `/notifications/inbox?orgId=${ORG}&status=unread`, { cookie })
    const unreadPage = inbox(unread.res.json())
    expect(unreadPage.inbox.map((n) => n.id)).toEqual(['ntf_billing00000000000000'])
    // Marking one read drops the org-wide unread count with it.
    expect(unreadPage.unreadTotal).toBe(1)

    const foreign = await callAsync(db, 'POST', `/notifications/inbox/ntf_nope/read?orgId=${ORG}`, { cookie })
    expect(foreign.res.statusCode).toBe(404)
    expect((foreign.res.json() as { error: { code: string } }).error.code).toBe('notifications.NOT_FOUND')
  })

  it('no session → 401; no orgId → 400 (the caller never names a recipient)', async () => {
    const db = makeDb().db
    const anon = await callAsync(db, 'GET', `/notifications/inbox?orgId=${ORG}`)
    expect(anon.res.statusCode).toBe(401)
    const cookie = await demoCookie(db)
    const noOrg = await callAsync(db, 'GET', '/notifications/inbox', { cookie })
    expect(noOrg.res.statusCode).toBe(400)
  })
})
