// Deterministic demo seed — mirrors the prod narrative in docs/deploy.md §Run modes:
// org "acme", user test@example.com / Test1234!, model qwen-test (available),
// ready deployment "qwen-test" (warm), plus entities to exercise every state.
//
// The demo user ALSO carries a verified phone (+86 13900139000): phone OTP is
// the only UI login path (the email/password forms were removed on 2026-10-22),
// and user-scoped seeds (notifications inbox) must stay reachable through it.
// 13800138000 stays UNREGISTERED on purpose — mock/phone.test.ts uses it for
// the 404 USER_NOT_FOUND path.
//
// Domain slices live in ./seed/* (split for file size, #37) — this file is the
// orchestrator: order matters, cross-references resolve through `db`.

import { createDb } from './db'
import type { Db } from './rows'
import type { SeedCtx } from './seed/ctx'
import { seedIdentity } from './seed/identity'
import { seedRegistry } from './seed/registry'
import { seedTraining } from './seed/training'
import { seedEval } from './seed/eval'
import { seedBilling } from './seed/billing'
import { seedContracts } from './seed/contracts'
import { seedNotifications } from './seed/notifications'
import { seedAudit } from './seed/audit'
import { seedAnnouncements } from './seed/announcements'

export { DEMO } from './seed/identity'

export function seedDb(now: () => number = Date.now): Db {
  const db = createDb(now)
  const t = now()
  const ctx: SeedCtx = { db, t, t0: t - 14 * 864e5, iso: (ms: number) => new Date(ms).toISOString() }

  seedIdentity(ctx)
  seedRegistry(ctx)
  seedTraining(ctx)
  seedEval(ctx)
  seedBilling(ctx)
  seedContracts(ctx)
  seedNotifications(ctx)
  seedAudit(ctx)
  seedAnnouncements(ctx)

  // No /webhooks seed — webhook CRUD lives at /observability/sla-webhook.
  // The audit ledger IS seeded (mock/seed/audit.ts): the framework's audit
  // module mounts GET /audit/entries (SaasKit 2.2.0), so the console's audit
  // page has a real surface to read.

  return db
}
