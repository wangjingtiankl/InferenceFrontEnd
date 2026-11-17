// Identity seeds — demo user/org, second member, API key. Split from seed.ts (#37).

import type { SeedCtx } from './ctx'

export const DEMO = {
  userId: 'usr_test000000000000000000',
  email: 'test@example.com',
  password: 'Test1234!',
  phone: '13900139000',
  phoneE164: '+8613900139000',
  orgName: 'acme',
  apiKey: 'sk-demo-0123456789abcdef0123456789abcdef',
  deploymentName: 'qwen-test',
} as const

export function seedIdentity(ctx: SeedCtx): void {
  const { db, t0, iso } = ctx
  db.users.push({
    id: DEMO.userId,
    email: DEMO.email,
    name: 'Test User',
    password: DEMO.password,
    phone: DEMO.phoneE164, // phone-OTP login lands on the SAME account — all seeds reachable
    createdAt: iso(t0),
  })
  // Every org here carries a UUID id: `orgId` is a uuid column on the wire and
  // the org-guard admits no other shape (src/modules/org-guard/service.ts:131-138,
  // mirrored in mock/handlers/util.ts) — so an id the console reads back from
  // `GET /orgs` stays usable on the very next org-scoped call. The values are
  // synthetic (all-1s) rather than random: the seeds and the suites below them
  // are meant to be readable and stable.
  db.orgs.push({ id: '11111111-1111-4111-8111-111111111111', name: DEMO.orgName, slug: 'acme', createdAt: iso(t0) })
  db.memberships.push({ orgId: '11111111-1111-4111-8111-111111111111', userId: DEMO.userId, role: 'owner', joinedAt: iso(t0) })
  // A phantom inviter org — the referral code IS the inviter's org id
  // (ADR-0042), validated as a uuid by referral-bind, like every org id on this
  // wire. Demo flow: open /?ref=<this id> signed out, sign in, watch the bind
  // toast.
  db.orgs.push({ id: 'f47ac10b-58cc-4372-a567-0e02b2c3d479', name: 'Inviter Demo Org', slug: 'inviter-demo', createdAt: iso(t0) })
  // Second org member so the /members page has a non-owner row to manage
  // (role change / remove) in mock-mode dev; no session until they sign in.
  db.users.push({
    id: 'usr_member000000000000000',
    email: 'alice@example.com',
    name: 'Alice Member',
    password: DEMO.password,
    createdAt: iso(t0 + 864e5),
  })
  db.memberships.push({ orgId: '11111111-1111-4111-8111-111111111111', userId: 'usr_member000000000000000', role: 'member', joinedAt: iso(t0 + 864e5) })

  db.apiKeys.push({
    id: 'key_demo0000000000000000000',
    orgId: '11111111-1111-4111-8111-111111111111',
    name: 'prod-demo',
    prefix: 'sk-demo',
    key: DEMO.apiKey,
    scopes: ['**'],
    createdAt: iso(t0 + 864e5),
  })
}
