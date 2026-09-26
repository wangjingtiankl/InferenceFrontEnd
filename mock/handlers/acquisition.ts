// Acquisition surfaces (/acquisition) — mirrors src/modules/auth-policy in
// F:/InferenceAndTrain. The one route here is the launch-grant claim: the ¥50
// grant is issued lazily off the org's first authenticated claim, idempotent
// per org, and a refusal is a 200 decision with a `reason` — never a 5xx, so
// the signup CTA keeps working.

import { ok, type Route } from '../router'
import { isoNow, newId } from '../db'
import { bodyObject, resolveOrg } from './util'

const LAUNCH_GRANT_CENTS = 5_000 // ¥50 (ADR-0037 decision 3)
const CHANNELS = ['landing', 'docs', 'console', 'referral', 'partner', 'ops', 'unknown']

export const acquisitionRoutes: Route[] = [
  {
    method: 'POST',
    pattern: '/acquisition/launch-grant',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      const channel = typeof b.channel === 'string' && CHANNELS.includes(b.channel) ? b.channel : 'unknown'
      const source = typeof b.source === 'string' && b.source ? b.source.slice(0, 200) : null

      const held = ctx.db.launchGrants.find((g) => g.orgId === org.orgId)
      if (held) {
        // Idempotent no-op — NOT a refusal (this org already holds its grant).
        ok(ctx, 200, { orgId: org.orgId, granted: false, grantId: null, reason: 'existing' })
        return
      }

      const row = {
        id: newId('grant'),
        orgId: org.orgId,
        amountCents: LAUNCH_GRANT_CENTS,
        channel,
        source,
        issuedAt: isoNow(ctx.db.now),
      }
      ctx.db.launchGrants.push(row)
      ok(ctx, 200, { orgId: org.orgId, granted: true, grantId: row.id, reason: 'issued' })
    },
  },
]
