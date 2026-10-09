// Contract settlement (ADR-0030) — orders, balances, entries + the wire
// helpers that compute the `overdue` read-surface flag. Split (#37).

import { fail, ok, type Ctx, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import type { ContractBalanceRow, ContractBalanceEntryRow, ContractOrderRow } from '../../rows'
import { bodyObject, notFoundInOrg, requireFields, resolveOrg } from '../util'

// ── Contract-settlement wire helpers ──
// `overdue` is a computed read-surface flag (never stored): a confirmed TERMS
// order past its settlement interval. The real service keys it off the
// settlement ledger; the mock approximates from createdAt + periodDays.
function isOrderOverdue(ctx: Ctx, o: ContractOrderRow): boolean {
  return (
    o.state === 'confirmed' &&
    o.settlementPeriodDays !== null &&
    ctx.db.now() > new Date(o.createdAt).getTime() + o.settlementPeriodDays * 864e5
  )
}

function wireOrder(ctx: Ctx, o: ContractOrderRow): ContractOrderRow & { overdue: boolean } {
  return { ...o, overdue: isOrderOverdue(ctx, o) }
}

/** Balance `overdue` mirrors isOrgTermsOverdue — any confirmed terms order past interval. */
function wireBalance(ctx: Ctx, b: ContractBalanceRow): ContractBalanceRow & { overdue: boolean } {
  const overdue = ctx.db.contractOrders.some((o) => o.orgId === b.orgId && isOrderOverdue(ctx, o))
  return { ...b, overdue }
}

export const mlopsContractRoutes: Route[] = [
  // ── Contract settlement (ADR-0030) ──
  // Wire parity with src/modules/contract-settlement: orders draft→confirmed→
  // settled/cancelled; confirm/receipt are operator-only /admin routes (never
  // edge-proxied, not part of the tenant contract — RC blocker 2026-09-27), so
  // the mock serves no tenant path for them; `overdue` is computed, never stored.
  {
    method: 'POST',
    pattern: '/orders',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['amountCents', 'titleType', 'title'])) return
      const amountCents = Number(b.amountCents)
      if (!Number.isInteger(amountCents) || amountCents < 1) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'amountCents must be a positive integer')
        return
      }
      const titleType = String(b.titleType)
      if (titleType !== 'personal' && titleType !== 'company') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `titleType must be personal|company, got ${titleType}`)
        return
      }
      if (titleType === 'company' && !String(b.taxId ?? '').trim()) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'taxId is required when titleType is company')
        return
      }
      const now = isoNow(ctx.db.now)
      const order: ContractOrderRow = {
        id: newId('ord'),
        orgId: org.orgId,
        amountCents,
        settlementPeriodDays: b.settlementPeriodDays != null ? Math.max(1, Math.floor(Number(b.settlementPeriodDays))) : null,
        titleType,
        title: String(b.title).trim(),
        taxId: typeof b.taxId === 'string' && b.taxId.trim() ? b.taxId.trim() : null,
        state: 'draft',
        createdAt: now,
        updatedAt: now,
      }
      ctx.db.contractOrders.push(order)
      ok(ctx, 201, { order: wireOrder(ctx, order) })
    },
  },
  {
    method: 'GET',
    pattern: '/orders',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const orders = ctx.db.contractOrders
        .filter((o) => o.orgId === org.orgId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((o) => wireOrder(ctx, o))
      ok(ctx, 200, { orders })
    },
  },
  {
    method: 'GET',
    pattern: '/orders/:orderId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const order = ctx.db.contractOrders.find((o) => o.id === ctx.params.orderId && o.orgId === org.orgId)
      if (!order) return void notFoundInOrg(ctx, 'contractSettlement.ORDER_NOT_FOUND', 'Order')
      ok(ctx, 200, { order: wireOrder(ctx, order) })
    },
  },
  {
    method: 'POST',
    pattern: '/orders/:orderId/cancel',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const order = ctx.db.contractOrders.find((o) => o.id === ctx.params.orderId && o.orgId === org.orgId)
      if (!order) return void notFoundInOrg(ctx, 'contractSettlement.ORDER_NOT_FOUND', 'Order')
      if (order.state !== 'draft' && order.state !== 'confirmed') {
        fail(ctx, 409, 'contractSettlement.ORDER_INVALID_STATE', `Order is ${order.state}, settled/cancelled are terminal`)
        return
      }
      order.state = 'cancelled'
      order.updatedAt = isoNow(ctx.db.now)
      ok(ctx, 200, { order: wireOrder(ctx, order) })
    },
  },
  {
    method: 'GET',
    pattern: '/balances',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const balance = ctx.db.contractBalances.find((b) => b.orgId === org.orgId) ?? null
      // grantCents rides beside the paid balance as its OWN figure (ADR-0037
      // decision 6) — the console never blends the two, and the wire carries no
      // grant expiry date.
      const grantCents = ctx.db.creditGrants
        .filter((g) => g.orgId === org.orgId)
        .reduce((sum, g) => sum + g.amountCents, 0)
      ok(ctx, 200, { balance: balance ? wireBalance(ctx, balance) : null, grantCents, receivableCents: 0 })
    },
  },
  {
    method: 'GET',
    pattern: '/balances/:balanceId/entries',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const balance = ctx.db.contractBalances.find((b) => b.id === ctx.params.balanceId && b.orgId === org.orgId)
      if (!balance) return void notFoundInOrg(ctx, 'contractSettlement.BALANCE_NOT_FOUND', 'Balance')
      const entries = ctx.db.contractBalanceEntries
        .filter((e) => e.balanceId === balance.id && e.orgId === org.orgId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      ok(ctx, 200, { entries })
    },
  },
]
