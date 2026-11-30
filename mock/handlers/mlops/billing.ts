
import { fail, ok, type Route, type ValidationIssue } from '../../router'
import { newId, isoNow } from '../../db'
import type { ContractBalanceEntryRow, InvoiceRow, TradeRow } from '../../rows'
import { bodyObject, ensurePooledBalance, requireFields, resolveOrg } from '../util'
import { inferenceChargedCny, inferenceRequestCount, storageCostCny, storageMeteredUsage, trainingChargedCny, trainingJobCount, windowFrom } from './meters'

const TRAINABLE_BASE_BOUND_B = 16

export const mlopsBillingRoutes: Route[] = [
  {
    method: 'GET',
    pattern: '/billing/inference/usage',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const { start, end } = windowFrom(ctx)
      ok(ctx, 200, {
        usage: {
          chargedCny: Number(inferenceChargedCny(ctx, org.orgId, start, end).toFixed(4)),
          requestCount: inferenceRequestCount(ctx, org.orgId, start, end),
          periodStart: start.toISOString(),
          periodEnd: end.toISOString(),
          linesAvailableFrom: '2026-09-15T00:00:00.000Z',
        },
      })
    },
  },
  {
    method: 'GET',
    pattern: '/billing/inference/lines',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const q = ctx.query
      const kind = q.get('kind') ?? undefined
      if (kind !== undefined && kind !== 'request' && kind !== 'occupancy_cycle' && kind !== 'media_job') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `Unknown kind ${kind}`, { param: 'kind' })
        return
      }
      const deploymentId = q.get('deploymentId') ?? undefined
      const limit = Math.min(500, Math.max(1, Number(q.get('limit') ?? '100') || 100))
      const cursor = q.get('cursor') ?? undefined
      const { start, end } = windowFrom(ctx)
      const snapshotRaw = q.get('snapshotTime')
      const snapshotMs = snapshotRaw ? new Date(snapshotRaw).getTime() : ctx.db.now()
      const snapshotTime = new Date(snapshotMs).toISOString()

      const rows = ctx.db.billingLines
        .filter((l) => l.orgId === org.orgId)
        .filter((l) => (deploymentId ? l.deploymentId === deploymentId : true))
        .filter((l) => (kind ? l.kind === kind : true))
        .filter((l) => {
          const t = new Date(l.billedAt).getTime()
          return t >= start.getTime() && t <= end.getTime() && t <= snapshotMs
        })
        .filter((l) => (cursor ? l.id > cursor : true))
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

      const page = rows.slice(0, limit)
      const nextCursor = rows.length > limit ? page[page.length - 1]!.id : null
      const lines = page.map(({ orgId: _orgId, gpuType: _gpuType, gpuCount: _gpuCount, billedGpuSeconds: _billedGpuSeconds, ...line }) => line)
      ok(ctx, 200, {
        lines,
        nextCursor,
        linesAvailableFrom: '2026-09-15T00:00:00.000Z',
        snapshotTime,
      })
    },
  },
  {
    method: 'GET',
    pattern: '/billing/training/usage',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const { start, end } = windowFrom(ctx)
      ok(ctx, 200, {
        usage: {
          chargedCny: Number(trainingChargedCny(ctx, org.orgId, start, end).toFixed(4)),
          jobCount: trainingJobCount(ctx, org.orgId, start, end),
          periodStart: start.toISOString(),
          periodEnd: end.toISOString(),
        },
      })
    },
  },
  {
    method: 'GET',
    pattern: '/billing/storage/usage',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const { start, end } = windowFrom(ctx)
      ok(ctx, 200, { usage: storageMeteredUsage(storageCostCny(ctx, org.orgId, start, end), start, end) })
    },
  },
  {
    method: 'GET',
    pattern: '/billing/eval/charges',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const limit = Math.min(100, Math.max(1, Number(ctx.query.get('limit') ?? '20') || 20))
      const charges = ctx.db.evalRuns
        .flatMap((r) => {
          if (r.orgId !== org.orgId || r.chargedCny === null || r.chargedCny <= 0) return []
          const completed = r.state === 'completed'
          if (!completed && r.state !== 'failed') return []
          return [
            {
              id: completed ? `chg_${r.id.slice(4)}` : null,
              orgId: r.orgId,
              runId: r.id,
              chargedCny: r.chargedCny,
              partiallyCharged: !completed,
              createdAt: r.updatedAt,
            },
          ]
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit)
      ok(ctx, 200, { charges })
    },
  },
  {
    method: 'POST',
    pattern: '/billing/training/estimate',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      const issues: ValidationIssue[] = []
      const positiveNumber = (key: string, integral: boolean): number | null => {
        const raw = b[key]
        if (typeof raw !== 'number' || !Number.isFinite(raw)) {
          issues.push({ code: 'invalid_type', expected: 'number', path: [key], message: `Expected number, received ${raw === undefined ? 'undefined' : typeof raw}` })
          return null
        }
        if (integral && !Number.isInteger(raw)) {
          issues.push({ code: 'invalid_type', expected: 'int', path: [key], message: `${key} must be an integer` })
          return null
        }
        if (raw <= 0) {
          issues.push({ code: 'too_small', type: integral ? 'int' : 'number', minimum: 0, inclusive: false, path: [key], message: 'Number must be greater than 0' })
          return null
        }
        return raw
      }
      const modelSizeB = positiveNumber('modelSizeB', false)
      const datasetRows = positiveNumber('datasetRows', true)
      const epochs = positiveNumber('epochs', true)
      const method = String(b.method ?? '')
      if (method !== 'lora' && method !== 'qlora') {
        issues.push({ code: 'invalid_enum_value', path: ['method'], message: "Invalid enum value. Expected 'lora' | 'qlora'" })
      }
      if (issues.length > 0) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'Invalid request arguments', issues)
        return
      }
      if ((modelSizeB ?? 0) > TRAINABLE_BASE_BOUND_B) {
        fail(
          ctx,
          400,
          'training-lifecycle.BASE_MODEL_OUT_OF_SCOPE',
          `declared base size ${modelSizeB}B is out of the self-serve training scope: LoRA/QLoRA covers a base of at most ${TRAINABLE_BASE_BOUND_B}B — pick a base at or below that bound`,
        )
        return
      }
      const bytesPerParam = method === 'qlora' ? 0.5 : 2
      const requiredMb = Math.ceil(((modelSizeB ?? 0) * 1e9 * bytesPerParam) / (1024 * 1024)) + 8192
      const gpu = ctx.db.gpuTypes
        .filter((g) => g.vramMb * 0.9 >= requiredMb)
        .sort((a, b2) => a.vramMb - b2.vramMb)[0] ?? ctx.db.gpuTypes[0]!
      const tokens = (datasetRows ?? 0) * 512 * (epochs ?? 0)
      const gpuSeconds = Math.round((6 * (modelSizeB ?? 0) * tokens) / 1e6)
      const costCny = gpuSeconds * gpu.pricePerSecondCny
      const priceCents = Math.max(200, Math.ceil(costCny * 1.6 * 100))
      ok(ctx, 200, {
        estimate: {
          priceCents,
          confidence: 'heuristic',
          priceProvenance: 'heuristic',
        },
      })
    },
  },

  {
    method: 'POST',
    pattern: '/billing/topup',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['amountCents', 'successUrl', 'cancelUrl'])) return
      const amountCents = Number(b.amountCents)
      if (!Number.isInteger(amountCents) || amountCents < 1_000 || amountCents > 5_000_000) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'amountCents must be an integer within ¥10..¥50,000')
        return
      }
      const now = isoNow(ctx.db.now)
      const outTradeNo = `mock_topup_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
      const trade: TradeRow = {
        outTradeNo,
        orgId: org.orgId,
        userId: ctx.user?.id ?? 'usr_mock',
        status: 'confirmed',
        amountCents,
        createdAt: now,
      }
      ctx.db.trades.push(trade)
      const balance = ensurePooledBalance(ctx, org.orgId)
      balance.balanceCents += amountCents
      balance.updatedAt = now
      const idempotencyKey = `topup:${outTradeNo}`
      if (!ctx.db.contractBalanceEntries.some((e) => e.idempotencyKey === idempotencyKey)) {
        const entry: ContractBalanceEntryRow = {
          id: newId('ent'),
          orgId: org.orgId,
          balanceId: balance.id,
          direction: 'credit',
          kind: 'topup',
          amountCents,
          meterKey: null,
          idempotencyKey,
          createdAt: now,
        }
        ctx.db.contractBalanceEntries.push(entry)
      }
      ok(ctx, 201, { checkout: { sessionId: `mock_cs_${Date.now().toString(36)}`, url: '/billing?topup=success', customerId: 'mock_cus_1' } })
    },
  },

  {
    method: 'POST',
    pattern: '/billing/order-checkout',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['orderId', 'successUrl', 'cancelUrl'])) return
      const order = ctx.db.contractOrders.find((o) => o.id === b.orderId && o.orgId === org.orgId)
      if (!order) {
        fail(ctx, 404, 'contract-settlement.ORDER_NOT_FOUND', 'Order not found in this org')
        return
      }
      if (order.state !== 'draft') {
        fail(ctx, 409, 'contract-settlement.ORDER_INVALID_STATE', `Order is ${order.state} - only a draft order takes a checkout`)
        return
      }
      if (order.settlementPeriodDays !== null) {
        fail(ctx, 400, 'billing.ORDER_CHECKOUT_UNSUPPORTED', 'TERMS orders settle through the operator path - self-serve Alipay checkout is PREPAY-only')
        return
      }
      if (order.amountCents < 1_000 || order.amountCents > 5_000_000) {
        fail(ctx, 400, 'billing.ORDER_CHECKOUT_UNSUPPORTED', `Order amount ${order.amountCents}c is outside the cashier's bounds (1000..5000000)`)
        return
      }
      const now = isoNow(ctx.db.now)
      const outTradeNo = `mock_orderpay_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
      ctx.db.trades.push({
        outTradeNo,
        orgId: org.orgId,
        userId: ctx.user?.id ?? 'usr_mock',
        orderId: order.id,
        status: 'confirmed',
        amountCents: order.amountCents,
        createdAt: now,
      })
      const idempotencyKey = `order-payment:${order.id}:${outTradeNo}`
      if (!ctx.db.contractPayments.some((p) => p.orderId === order.id && p.reference === outTradeNo)) {
        ctx.db.contractPayments.push({ id: newId('pay'), orgId: org.orgId, orderId: order.id, amountCents: order.amountCents, reference: outTradeNo, receivedAt: now, createdAt: now })
      }
      const balance = ensurePooledBalance(ctx, org.orgId)
      if (!ctx.db.contractBalanceEntries.some((e) => e.idempotencyKey === idempotencyKey)) {
        ctx.db.contractBalanceEntries.push({ id: newId('ent'), orgId: org.orgId, balanceId: balance.id, direction: 'credit', kind: 'order-payment', amountCents: order.amountCents, meterKey: null, idempotencyKey, createdAt: now })
        balance.balanceCents += order.amountCents
        balance.updatedAt = now
      }
      order.state = 'settled'
      order.updatedAt = now
      ok(ctx, 201, { checkout: { sessionId: `mock_cs_${Date.now().toString(36)}`, url: '/contracts?checkout=success', customerId: 'mock_cus_1' } })
    },
  },

  {
    method: 'GET',
    pattern: '/billing/invoice-requests',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const invoices = ctx.db.invoices
        .filter((i) => i.orgId === org.orgId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      ok(ctx, 200, { invoices })
    },
  },
  {
    method: 'POST',
    pattern: '/billing/invoice-requests',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      const hasTrade = typeof b.outTradeNo === 'string' && b.outTradeNo.trim() !== ''
      const hasOrder = typeof b.orderId === 'string' && b.orderId.trim() !== ''
      if (hasTrade === hasOrder) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'provide exactly one of outTradeNo / orderId')
        return
      }
      if (hasOrder) {
        if (b.titleType !== undefined || b.title !== undefined || b.taxId !== undefined) {
          fail(ctx, 400, 'core.INVALID_ARGUMENT', 'title fields are recorded on the contract order - omit them when invoicing by orderId')
          return
        }
        const order = ctx.db.contractOrders.find((o) => o.id === b.orderId && o.orgId === org.orgId)
        if (!order || (order.state !== 'confirmed' && order.state !== 'settled')) {
          fail(ctx, 404, 'invoicing.OBLIGATION_NOT_FOUND', `No settled obligation '${String(b.orderId)}' in this org`)
          return
        }
        if (ctx.db.invoices.some((x) => x.orderId === order.id)) {
          fail(ctx, 409, 'invoicing.INVOICE_ALREADY_REQUESTED', `Order '${order.id}' already has an invoice request`)
          return
        }
        const now = isoNow(ctx.db.now)
        const invoice: InvoiceRow = {
          id: newId('inv'),
          orgId: org.orgId,
          userId: ctx.user?.id ?? 'usr_mock',
          outTradeNo: null,
          orderId: order.id,
          titleType: order.titleType,
          title: order.title,
          taxId: order.taxId,
          amountCents: null,
          invoiceNumber: null,
          status: 'requested',
          createdAt: now,
          updatedAt: now,
          issuedAt: null,
        }
        ctx.db.invoices.push(invoice)
        ok(ctx, 200, { invoice })
        return
      }
      if (!requireFields(ctx, b, ['outTradeNo', 'titleType', 'title'])) return
      const outTradeNo = String(b.outTradeNo).trim()
      const titleType = String(b.titleType)
      const title = String(b.title).trim()
      const taxId = typeof b.taxId === 'string' && b.taxId.trim() ? b.taxId.trim() : undefined
      if (titleType !== 'personal' && titleType !== 'company') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `titleType must be personal|company, got ${titleType}`)
        return
      }
      if (titleType === 'company' && !taxId) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'taxId is required when titleType is company')
        return
      }
      const trade = ctx.db.trades.find((x) => x.outTradeNo === outTradeNo)
      if (!trade || trade.orgId !== org.orgId) {
        fail(ctx, 404, 'invoicing.TRADE_NOT_FOUND', `No confirmed trade '${outTradeNo}' in this org`)
        return
      }
      if (trade.status !== 'confirmed') {
        fail(ctx, 400, 'invoicing.TRADE_NOT_CONFIRMED', `Trade '${outTradeNo}' is not settled yet (status=${trade.status})`)
        return
      }
      if (ctx.db.invoices.some((x) => x.outTradeNo === outTradeNo)) {
        fail(ctx, 409, 'invoicing.INVOICE_ALREADY_REQUESTED', `Trade '${outTradeNo}' already has an invoice request`)
        return
      }
      const now = isoNow(ctx.db.now)
      const invoice: InvoiceRow = {
        id: newId('inv'),
        orgId: org.orgId,
        userId: trade.userId,
        outTradeNo,
        titleType,
        title,
        taxId: taxId ?? null,
        amountCents: null,
        invoiceNumber: null,
        status: 'requested',
        createdAt: now,
        updatedAt: now,
        issuedAt: null,
      }
      ctx.db.invoices.push(invoice)
      ok(ctx, 200, { invoice })
    },
  },
]
