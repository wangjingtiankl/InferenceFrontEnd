// Billing — usage meters, inference lines, eval charges, estimates, topup
// (ADR-0041 wallet funding), subscription checkout, invoice requests.
// Split from handlers/mlops.ts (#37).

import { fail, ok, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import type { ContractBalanceEntryRow, InvoiceRow, TradeRow } from '../../rows'
import { bodyObject, requireFields, resolveOrg } from '../util'
import { inferenceGpuSeconds, meteredUsage, storageCostCny, trainingGpuSeconds, windowFrom } from './meters'

// Mirrors the backend planMap (composition.ts, ADR-0028): checkout resolves the
// provider first (billing.INVALID_PROVIDER), then priceId (billing.INVALID_PRICE).
const CHECKOUT_PRICE_IDS: Record<string, string[]> = {
  alipay: ['price_payg_monthly', 'price_committed_monthly'],
  wechat_pay: ['price_payg_monthly', 'price_committed_monthly'],
  mock: ['price_mock', 'price_mock_committed'],
}

export const mlopsBillingRoutes: Route[] = [
  // ── Billing ──
  {
    method: 'GET',
    pattern: '/billing/inference/usage',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const { start, end } = windowFrom(ctx)
      ok(ctx, 200, { usage: meteredUsage(inferenceGpuSeconds(ctx, org.orgId, start, end), start, end) })
    },
  },
  {
    // GET /billing/inference/lines — per-billed-unit detail (issue 11 item 2).
    // Keyset by line id (ULID mint order); ?snapshotTime= bounds the walk's
    // billed_at upper edge so a mid-walk commit can't hide below the cursor.
    // linesAvailableFrom = the table's deploy marker — a window starting before
    // it is PARTIAL (no lines existed yet, the sum understates usage).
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
      // orgId is row-internal — the tenant line shape never carries it. So is
      // the CARD (ADR-0052 §billing face): the row keeps it as the metering
      // basis, the tenant wire names no card type and no card count.
      const lines = page.map(({ orgId: _orgId, gpuType: _gpuType, gpuCount: _gpuCount, ...line }) => line)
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
      ok(ctx, 200, { usage: meteredUsage(trainingGpuSeconds(ctx, org.orgId, start, end), start, end) })
    },
  },
  {
    method: 'GET',
    pattern: '/billing/storage/usage',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const { start, end } = windowFrom(ctx)
      ok(ctx, 200, { usage: meteredUsage(storageCostCny(ctx, start, end), start, end) })
    },
  },
  {
    // GET /billing/eval/charges — one priced row per run that was charged
    // (backlog 14-S3, #58/#61/#62). A COMPLETED run carries its line item; a
    // FAILED run that had already drawn for some of its legs carries what it
    // paid, with `id` NULL and `partiallyCharged` true. Totals only — no rate,
    // no source cost, no card (#58).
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
              // A completed run has a line item of its own; a failed run's
              // charge is a ledger accrual and has none (#62).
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
      const modelSizeB = Number(b.modelSizeB ?? 7) || 7
      const datasetRows = Number(b.datasetRows ?? 1000) || 1000
      const epochs = Number(b.epochs ?? 3) || 3
      const method = String(b.method ?? 'lora')
      // ADR-0052 §the training face: the platform trains LoRA/QLoRA only, and
      // the estimate body names the JOB — no card, no card count.
      if (method !== 'lora' && method !== 'qlora') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'method must be one of lora|qlora')
        return
      }
      // The platform picks the machine; the mock's own simplification is the
      // smallest catalog card that fits the base (4-bit base for qlora).
      const bytesPerParam = method === 'qlora' ? 0.5 : 2
      const requiredMb = Math.ceil((modelSizeB * 1e9 * bytesPerParam) / (1024 * 1024)) + 8192
      const gpu = ctx.db.gpuTypes
        .filter((g) => g.vramMb * 0.9 >= requiredMb)
        .sort((a, b2) => a.vramMb - b2.vramMb)[0] ?? ctx.db.gpuTypes[0]!
      // Heuristic: 6 × params × tokens seconds on the chosen card, ~512
      // tokens/row/epoch. The wire is ONE number plus its confidence — the
      // card-hour basis, the cost and the margin are the platform's.
      const tokens = datasetRows * 512 * epochs
      const gpuSeconds = Math.round((6 * modelSizeB * tokens) / 1e6)
      const costCny = gpuSeconds * gpu.pricePerSecondCny
      const priceCents = Math.max(200, Math.ceil(costCny * 1.6 * 100))
      ok(ctx, 200, {
        estimate: {
          priceCents,
          confidence: 'heuristic',
        },
      })
    },
  },

  // ── Billing topup (ADR-0041 wallet funding — the LIVE funding path) ──
  // POST /billing/topup → 201 {checkout:{sessionId,url,customerId}}, mirroring
  // billing-reconcile's route (amountCents bounds 1000..5_000_000 per
  // walletTopupCheckoutSchema). Deliberate deviation: with no Alipay provider
  // the mock settles the trade INSTANTLY — it records a confirmed
  // billing_reconcile_trades row (invoice-requests can target it) and credits
  // the org's pooled balance right away, so the ?topup=success return flow
  // shows the new balance on the first poll instead of never.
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
      // Credit the pooled prepaid balance (create-on-first-credit, like the
      // reconcile sweep's confirm path), with an idempotent entry keyed on the
      // trade so a retried checkout can't double-credit.
      let balance = ctx.db.contractBalances.find((x) => x.orgId === org.orgId)
      if (!balance) {
        balance = {
          id: newId('bal'),
          orgId: org.orgId,
          balanceCents: 0,
          remainderMillicents: 0,
          expiresAt: null,
          state: 'active',
          createdAt: now,
          updatedAt: now,
        }
        ctx.db.contractBalances.push(balance)
      }
      balance.balanceCents += amountCents
      balance.updatedAt = now
      const idempotencyKey = `topup:${outTradeNo}`
      if (!ctx.db.contractBalanceEntries.some((e) => e.idempotencyKey === idempotencyKey)) {
        const entry: ContractBalanceEntryRow = {
          id: newId('ent'),
          orgId: org.orgId,
          balanceId: balance.id,
          direction: 'credit',
          kind: 'topup', // paid wallet funding — distinct from order receipts and grants
          amountCents,
          meterKey: null,
          idempotencyKey,
          createdAt: now,
        }
        ctx.db.contractBalanceEntries.push(entry)
      }
      // Relative url — passes the console's safeCheckoutTarget allowlist and
      // lands back on /billing where the balance poll shows the credit.
      ok(ctx, 201, { checkout: { sessionId: `mock_cs_${Date.now().toString(36)}`, url: '/billing?topup=success', customerId: 'mock_cus_1' } })
    },
  },

  // ── Contract PREPAY order checkout (gh #199 slice 1, decision C) ──
  // POST /billing/order-checkout → {checkout:{sessionId,url,customerId}},
  // mirroring billing-reconcile.createOrderPaymentCheckout: the ORDER's
  // contracted amount (never client-supplied), PREPAY-only, draft-only.
  // Same deliberate deviation as /billing/topup: with no Alipay provider the
  // mock settles INSTANTLY — confirmed trade (orderId set, the field that
  // routes the sweep's order branch), receipt + order-payment credit +
  // order→settled, all in the checkout call.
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
      // settleOrderTradePayment, minus the provider query: receipt (idempotent
      // per reference) → order-payment credit → order settles.
      const idempotencyKey = `order-payment:${order.id}:${outTradeNo}`
      if (!ctx.db.contractPayments.some((p) => p.orderId === order.id && p.reference === outTradeNo)) {
        ctx.db.contractPayments.push({ id: newId('pay'), orgId: org.orgId, orderId: order.id, amountCents: order.amountCents, reference: outTradeNo, receivedAt: now, createdAt: now })
      }
      let balance = ctx.db.contractBalances.find((x) => x.orgId === org.orgId)
      if (!balance) {
        balance = { id: newId('bal'), orgId: org.orgId, balanceCents: 0, remainderMillicents: 0, expiresAt: null, state: 'active', createdAt: now, updatedAt: now }
        ctx.db.contractBalances.push(balance)
      }
      if (!ctx.db.contractBalanceEntries.some((e) => e.idempotencyKey === idempotencyKey)) {
        ctx.db.contractBalanceEntries.push({ id: newId('ent'), orgId: org.orgId, balanceId: balance.id, direction: 'credit', kind: 'order-payment', amountCents: order.amountCents, meterKey: null, idempotencyKey, createdAt: now })
        balance.balanceCents += order.amountCents
        balance.updatedAt = now
      }
      order.state = 'settled'
      order.updatedAt = now
      // Relative url — passes safeCheckoutTarget and lands back on /contracts.
      ok(ctx, 201, { checkout: { sessionId: `mock_cs_${Date.now().toString(36)}`, url: '/contracts?checkout=success', customerId: 'mock_cus_1' } })
    },
  },

  // ── Billing subscription (Alipay checkout) ──
  // Demo seed has NO subscription: GET always answers { subscription: null } so the
  // console exercises the upgrade path. checkout loops back in-page via a relative url.
  {
    method: 'GET',
    pattern: '/billing/subscription',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      ok(ctx, 200, { subscription: null })
    },
  },
  {
    method: 'POST',
    pattern: '/billing/checkout',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['priceId', 'provider', 'successUrl', 'cancelUrl'])) return
      const ids = CHECKOUT_PRICE_IDS[String(b.provider)]
      if (!ids) return void fail(ctx, 400, 'billing.INVALID_PROVIDER', `Unknown provider ${String(b.provider)}`)
      if (!ids.includes(String(b.priceId))) {
        return void fail(ctx, 400, 'billing.INVALID_PRICE', `Price ID ${String(b.priceId)} not found for provider ${String(b.provider)}`)
      }
      ok(ctx, 201, { sessionId: 'mock_cs_1', url: '/billing?checkout=success', customerId: 'mock_cus_1' })
    },
  },
  {
    method: 'POST',
    pattern: '/billing/cancel',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      // Backend resolves the subscription from session+org — no body.
      ok(ctx, 200, { canceled: true })
    },
  },

  // ── Billing invoice requests (product invoicing module) ──
  // Mirrors src/modules/invoicing: orgId via ?orgId= (resolveOrg query wins, body
  // accepted); trade lookup by globally-unique out_trade_no where a foreign-org
  // trade is the SAME 404 as a missing one (no existence leak); only 'confirmed'
  // trades are invoicable; a repeat request hits the UNIQUE (out_trade_no) backstop
  // → 409. amountCents/invoiceNumber stay null until the (human) back office issues.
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
      // requestInvoiceSchema (13-S4): exactly one of outTradeNo (trade side —
      // caller supplies title fields) / orderId (contract side — the order's
      // recorded invoicing details are authoritative, re-keying rejected).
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
          // Nonexistent, foreign, or non-invoiceable — the same 404 (no leak).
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
      // Zod-first parity (requestInvoiceSchema): missing fields → 400 INVALID_ARGUMENT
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
