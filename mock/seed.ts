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


  return db
}
