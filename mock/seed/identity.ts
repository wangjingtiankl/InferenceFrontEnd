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
    phone: DEMO.phoneE164,
    createdAt: iso(t0),
  })
  db.orgs.push({ id: '11111111-1111-4111-8111-111111111111', name: DEMO.orgName, slug: 'acme', createdAt: iso(t0) })
  db.memberships.push({ orgId: '11111111-1111-4111-8111-111111111111', userId: DEMO.userId, role: 'owner', joinedAt: iso(t0) })
  db.orgs.push({ id: 'f47ac10b-58cc-4372-a567-0e02b2c3d479', name: 'Inviter Demo Org', slug: 'inviter-demo', createdAt: iso(t0) })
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
