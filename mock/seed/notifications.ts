import type { SeedCtx } from './ctx'

export function seedNotifications(ctx: SeedCtx): void {
  const { db, t, iso } = ctx
  db.notifications.push(
    {
      id: 'ntf_poolreminder0000000',
      orgId: '11111111-1111-4111-8111-111111111111',
      userId: 'usr_test000000000000000000',
      eventType: 'billing.pool_reminder',
      sourceModule: 'contract-settlement',
      sourceId: 'pool-reminder:1',
      category: 'system',
      priority: 'high',
      title: 'Top up ¥19.00 to cover the next billing cycle',
      body:
        'Your drawable pool is ¥5.00 — prepaid balance ¥2.00 plus promotional grant ¥3.00 — which is ' +
        '¥19.00 short of the ¥24.00 your running deployments need for the next billing cycle. ' +
        'Prepaid balance is your money: it is spendable down to zero and refundable. At zero, new cycles ' +
        'are refused and running deployments stop consuming — nothing is deleted, and a top-up resumes service.',
      data: { actionUrl: '/billing?topup=19.00', crossingSeq: 1, shortfallCents: 1900, requiredCents: 2400 },
      actorId: null,
      locale: null,
      readAt: null,
      archivedAt: null,
      expiresAt: null,
      createdAt: iso(t - 3600_000),
    },
    {
      id: 'ntf_deploy000000000000000',
      orgId: '11111111-1111-4111-8111-111111111111',
      userId: 'usr_test000000000000000000',
      eventType: 'deployments.deployment.ready',
      sourceModule: 'observability',
      sourceId: 'deployment:dep_qwentest0000000000000',
      category: 'transactional',
      priority: 'normal',
      title: 'Deployment ready',
      body: 'qwen-test is ready (mock seed).',
      data: { actionUrl: '/deployments/dep_qwentest0000000000000' },
      actorId: null,
      locale: null,
      readAt: iso(t - 1800_000),
      archivedAt: null,
      expiresAt: null,
      createdAt: iso(t - 3600_000),
    },
    {
      id: 'ntf_billing00000000000000',
      orgId: '11111111-1111-4111-8111-111111111111',
      userId: 'usr_test000000000000000000',
      eventType: 'billing.usage_milestone',
      sourceModule: 'inference-billing',
      sourceId: null,
      category: 'transactional',
      priority: 'normal',
      title: 'Usage milestone',
      body: 'Inference usage exceeded 500k tokens this week (mock seed).',
      data: null,
      actorId: null,
      locale: null,
      readAt: null,
      archivedAt: null,
      expiresAt: null,
      createdAt: iso(t - 7200_000),
    },
  )
}
