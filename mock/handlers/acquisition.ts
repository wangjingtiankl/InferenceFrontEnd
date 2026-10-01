// Acquisition surfaces (/acquisition) — mirrors src/modules/auth-policy +
// billing-reconcile in F:/InferenceAndTrain (ADR-0042). The launch grant is
// retired: binding a referral code is now the only acquisition action here —
// it moves NO money, it writes the once-ever invitee→inviter edge that the
// backend's referral_rewards aging rows hang off (¥20 a side, released seven
// days after the invitee's first top-up settles without a refund). A refusal
// is a 200 decision with a `reason` — never a 5xx, so the signup CTA keeps
// working. The mock has no top-up flow, so reward rows never advance past
// what callers see in GET /acquisition/referral (reward stays null).

import { fail, ok, type Route } from '../router'
import { findOrg, isoNow, newId } from '../db'
import { bodyObject, resolveOrg } from './util'

const CHANNELS = ['landing', 'docs', 'console', 'referral', 'partner', 'ops', 'unknown']
const REF_CODE_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const acquisitionRoutes: Route[] = [
  {
    method: 'POST',
    pattern: '/acquisition/referral-bind',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      const code = typeof b.code === 'string' ? b.code.trim().toLowerCase() : ''
      if (!REF_CODE_RE.test(code)) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'code must be a uuid — the inviter org id', { param: 'code' })
        return
      }
      const channel = typeof b.channel === 'string' && CHANNELS.includes(b.channel) ? b.channel : 'unknown'
      const source = typeof b.source === 'string' && b.source ? b.source.slice(0, 200) : null

      const held = ctx.db.referralBindings.find((r) => r.orgId === org.orgId)
      if (held) {
        // Idempotent no-op — NOT a refusal (this org already answered).
        ok(ctx, 200, { orgId: org.orgId, bound: false, inviterOrgId: held.inviterOrgId, reason: 'existing' })
        return
      }
      if (code === org.orgId) {
        ok(ctx, 200, { orgId: org.orgId, bound: false, inviterOrgId: null, reason: 'self_referral' })
        return
      }
      if (!findOrg(ctx.db, code)) {
        ok(ctx, 200, { orgId: org.orgId, bound: false, inviterOrgId: null, reason: 'unknown_inviter' })
        return
      }

      const row = {
        id: newId('rfb'),
        orgId: org.orgId,
        inviterOrgId: code,
        channel,
        source,
        createdAt: isoNow(ctx.db.now),
      }
      ctx.db.referralBindings.push(row)
      ok(ctx, 200, { orgId: org.orgId, bound: true, inviterOrgId: code, reason: 'bound' })
    },
  },
  {
    method: 'GET',
    pattern: '/acquisition/referral',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const binding = ctx.db.referralBindings.find((r) => r.orgId === org.orgId)
      // The mock has no top-up flow, so the invitee reward row never opens —
      // it stays null. inviterRewardCount counts issued 'referral' grants
      // addressed to this org (one per distinct invitee that aged out).
      const inviterRewardCount = ctx.db.creditGrants.filter(
        (g) => g.orgId === org.orgId && g.reason === 'referral',
      ).length
      ok(ctx, 200, {
        orgId: org.orgId,
        inviterOrgId: binding?.inviterOrgId ?? null,
        reward: null,
        inviterRewardCount,
      })
    },
  },
]
