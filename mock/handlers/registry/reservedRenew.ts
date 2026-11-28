
import { fail, ok, type Route } from '../../router'
import { isoNow } from '../../db'
import type { ReservedDurationRow } from '../../rows'
import { bodyObject, notFoundInOrg, requireFields, resolveOrg, toWireDeployment } from '../util'
import { RESERVED_TIER_WINDOWS, debitReservedEndpoint, rowTierPrice } from './reservedBasis'

export const registryReservedRenewRoutes: Route[] = [
  {
    method: 'GET',
    pattern: '/deployments/:deploymentId/reserved-price',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const d = ctx.db.deployments.find((x) => x.id === ctx.params.deploymentId && x.orgId === org.orgId)
      if (!d) return void notFoundInOrg(ctx, 'deployment-lifecycle.DEPLOYMENT_NOT_FOUND', 'Deployment')
      if (d.billingMode !== 'prepaid' || !d.reservedQuoteHandle) {
        fail(ctx, 409, 'deployment-lifecycle.INVALID_STATE_TRANSITION', `Deployment ${d.id} is not a prepaid reserved endpoint`)
        return
      }
      const quote = ctx.db.reservedQuotes.find((q) => q.handle === d.reservedQuoteHandle)
      if (!quote) {
        fail(ctx, 409, 'deployment-lifecycle.INVALID_STATE_TRANSITION', `Deployment ${d.id} has no quote to price from`)
        return
      }
      ok(ctx, 200, { tiers: quote.tiers })
    },
  },
  {
    method: 'POST',
    pattern: '/deployments/:deploymentId/renew',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const d = ctx.db.deployments.find((x) => x.id === ctx.params.deploymentId && x.orgId === org.orgId)
      if (!d) return void notFoundInOrg(ctx, 'deployment-lifecycle.DEPLOYMENT_NOT_FOUND', 'Deployment')
      if (d.billingMode !== 'prepaid') {
        fail(ctx, 409, 'deployment-lifecycle.INVALID_STATE_TRANSITION', `Deployment ${d.id} is not a prepaid reserved endpoint`)
        return
      }
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['duration', 'expectedReservedUntil'])) return
      const duration = String(b.duration) as ReservedDurationRow
      if (!(duration in RESERVED_TIER_WINDOWS)) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `Unknown duration ${duration}`, { param: 'duration' })
        return
      }
      if (d.reservedUntil !== b.expectedReservedUntil) {
        fail(ctx, 409, 'deployment-lifecycle.RESERVATION_CONFLICT', 'Reservation window changed — refetch before renewing')
        return
      }
      const paidCents = rowTierPrice(ctx.db, d, duration)
      const debit = debitReservedEndpoint(
        ctx,
        org.orgId,
        paidCents,
        d.projectId ?? null,
        `reserved-endpoint-renew:${d.id}:${String(b.expectedReservedUntil)}`,
      )
      if (!debit.ok) {
        fail(ctx, debit.status, debit.code, debit.message)
        return
      }
      const base = Math.max(ctx.db.now(), Date.parse(d.reservedUntil!))
      d.reservedUntil = new Date(base + RESERVED_TIER_WINDOWS[duration].seconds * 1000).toISOString()
      d.reservedDuration = duration
      d.updatedAt = isoNow(ctx.db.now)
      ok(ctx, 200, { deployment: toWireDeployment(d), paidCents, reservedUntil: d.reservedUntil, duration })
    },
  },
]
