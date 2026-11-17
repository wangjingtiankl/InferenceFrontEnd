// Contract tests (acquisition & notifications slice — split from
// contract.test.ts, #37): every mock response must survive the frontend's own
// standard envelope peel, then yield the documented key the matching resource
// fetcher digs.

import { beforeEach, describe, expect, it } from 'vitest'
import { peelEnvelope } from '../src/lib/transport'
import { callAsync, makeDb, demoCookie, errorCode, ORG } from './testkit'
import type { Db } from './rows'

let db: Db
let cookie: Record<string, string>

beforeEach(async () => {
  db = makeDb().db
  cookie = await demoCookie(db)
})

describe('acquisition — deposit-gated referral (ADR-0042)', () => {
  const INVITER = 'f47ac10b-58cc-4372-a567-0e02b2c3d479' // seeded phantom org

  it('POST /acquisition/referral-bind binds once, then answers existing — a refusal is never a 5xx', async () => {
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
    // A self-referral needs the caller's OWN org id as the code, and the code
    // is validated as a uuid (an org id IS a uuid on this wire — the guard's
    // shape admission, mock/handlers/util.ts). Rather than point the demo org
    // at itself and mutate its referral row, seed a second org the demo user
    // BELONGS to (the org guard 403s an org it does not, exactly like the
    // backend) and let that one refer to itself.
    const SELF = '22222222-2222-2222-2222-222222222222'
    db.orgs.push({ id: SELF, name: 'Self', slug: 'self', createdAt: new Date(db.now()).toISOString() })
    db.memberships.push({ orgId: SELF, userId: 'usr_test000000000000000000', role: 'owner' })

    const self = await callAsync(db, 'POST', `/acquisition/referral-bind?orgId=${SELF}`, {
      cookie,
      body: { code: SELF },
    })
    expect(self.res.statusCode).toBe(200)
    expect(peelEnvelope<{ bound: boolean; reason: string }>(self.res.json())).toMatchObject({
      bound: false,
      reason: 'self_referral',
    })

    // Claiming an org you are NOT a member of is the guard's 403 — it never
    // reaches the handler, so it is not a decision.
    const notMine = await callAsync(db, 'POST', `/acquisition/referral-bind?orgId=${INVITER}`, {
      cookie,
      body: { code: INVITER },
    })
    expect(notMine.res.statusCode).toBe(403)
    expect(errorCode(notMine.res)).toBe('org.NOT_A_MEMBER')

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
    const anon = await callAsync(db, 'GET', `/notifications/inbox?orgId=${ORG}`)
    expect(anon.res.statusCode).toBe(401)
    const noOrg = await callAsync(db, 'GET', '/notifications/inbox', { cookie })
    expect(noOrg.res.statusCode).toBe(400)
  })

  it('claiming an org you do not belong to (or an unknown orgId) is 403 org.NOT_A_MEMBER — the gate fails closed', async () => {
    // The seed's second org (the referral inviter) has no membership row for
    // the demo user, and an unknown org has none either — the org-guard
    // refuses both with the same 403 before the inbox is read (fail closed).
    const other = 'f47ac10b-58cc-4372-a567-0e02b2c3d479'
    const notMine = await callAsync(db, 'GET', `/notifications/inbox?orgId=${other}`, { cookie })
    expect(notMine.res.statusCode).toBe(403)
    expect(errorCode(notMine.res)).toBe('org.NOT_A_MEMBER')

    // A uuid that names nothing at all still fails closed at the membership
    // query — the guard does not tell "unknown org" from "not your org".
    const unknown = await callAsync(db, 'GET', '/notifications/inbox?orgId=9e10f2a3-4b5c-4d6e-8f70-a1b2c3d4e5f6', { cookie })
    expect(unknown.res.statusCode).toBe(403)
    expect(errorCode(unknown.res)).toBe('org.NOT_A_MEMBER')

    // …while a value that is not even a uuid is refused one step earlier, by
    // the guard's shape admission (src/modules/org-guard/service.ts:131-138).
    const malformed = await callAsync(db, 'GET', '/notifications/inbox?orgId=org_nope', { cookie })
    expect(malformed.res.statusCode).toBe(400)
    expect(errorCode(malformed.res)).toBe('core.INVALID_ARGUMENT')
  })
})
