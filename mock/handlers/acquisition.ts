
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
