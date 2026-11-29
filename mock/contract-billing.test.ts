import { beforeEach, describe, expect, it } from 'vitest'
import { peelEnvelope } from '../src/lib/transport'
import { callAsync, makeDb, demoCookie, ORG, dig } from './testkit'
import { allRoutes } from './server'
import { matchRoute } from './router'
import type { Db } from './rows'

let db: Db
let cookie: Record<string, string>

beforeEach(async () => {
  db = makeDb().db
  cookie = await demoCookie(db)
})

describe('billing & observability', () => {
  it('billing usage returns money plus the customer\'s own count (ADR-0060)', async () => {
    const { res } = await callAsync(db, 'GET', `/billing/inference/usage?orgId=${ORG}&startDate=2020-01-01T00:00:00Z&endDate=2030-01-01T00:00:00Z`, { cookie })
    expect(res.statusCode).toBe(200)
    const data = peelEnvelope<{ usage: { chargedCny: number; requestCount: number; periodStart: string; periodEnd: string; linesAvailableFrom: string } }>(res.json())
    expect(data.usage.chargedCny).toBeGreaterThan(0)
    expect(data.usage.requestCount).toBeGreaterThan(0)
    expect(data.usage.periodStart).toBe('2020-01-01T00:00:00.000Z')
    expect(data.usage.periodEnd).toBe('2030-01-01T00:00:00.000Z')
    expect(data.usage.linesAvailableFrom).toBe('2026-09-15T00:00:00.000Z')
    expect('value' in data.usage).toBe(false)
  })

  it('training usage returns the money the org was charged plus its own job count (ADR-0060)', async () => {
    const { res } = await callAsync(db, 'GET', `/billing/training/usage?orgId=${ORG}&startDate=2020-01-01T00:00:00Z&endDate=2030-01-01T00:00:00Z`, { cookie })
    expect(res.statusCode).toBe(200)
    const data = peelEnvelope<{ usage: { chargedCny: number; jobCount: number; periodStart: string; periodEnd: string } }>(res.json())
    expect(data.usage.chargedCny).toBeGreaterThan(0)
    expect(data.usage.jobCount).toBeGreaterThan(0)
    expect(data.usage.periodStart).toBe('2020-01-01T00:00:00.000Z')
    expect(data.usage.periodEnd).toBe('2030-01-01T00:00:00.000Z')
    expect('value' in data.usage).toBe(false)
  })

  it('POST /billing/topup answers 201 {checkout} with a same-origin url; the mock settles instantly (balance credited, bounds enforced)', async () => {
    const before = dig<{ balanceCents: number } | null>(
      (await callAsync(db, 'GET', `/balances?orgId=${ORG}`, { cookie })).res.json(),
      'balance',
    )
    const base = before?.balanceCents ?? 0
    const { res } = await callAsync(db, 'POST', `/billing/topup?orgId=${ORG}`, {
      cookie,
      body: { amountCents: 1000_00, successUrl: 'http://localhost:5173/billing?topup=success', cancelUrl: 'http://localhost:5173/billing?topup=cancel' },
    })
    expect(res.statusCode).toBe(201)
    const checkout = dig<{ sessionId: string; url: string; customerId: string }>(res.json(), 'checkout')
    expect(checkout.url).toBe('/billing?topup=success')
    expect(checkout.sessionId).toBeTruthy()
    const after = dig<{ id: string; balanceCents: number } | null>(
      (await callAsync(db, 'GET', `/balances?orgId=${ORG}`, { cookie })).res.json(),
      'balance',
    )
    expect(after?.balanceCents).toBe(base + 1000_00)
    const topupEntries = dig<{ direction: string; kind?: string; idempotencyKey: string }[]>(
      (await callAsync(db, 'GET', `/balances/${after!.id}/entries?orgId=${ORG}`, { cookie })).res.json(),
      'entries',
    )
    expect(topupEntries.find((e) => e.idempotencyKey.startsWith('topup:'))?.kind).toBe('topup')
    const bad = await callAsync(db, 'POST', `/billing/topup?orgId=${ORG}`, {
      cookie,
      body: { amountCents: 5, successUrl: 'http://localhost:5173/billing', cancelUrl: 'http://localhost:5173/billing' },
    })
    expect(bad.res.statusCode).toBe(400)
  })

  it('GET /training/limits carries only the single concurrency ceiling (no plan tier, no entitlement flags)', async () => {
    const { res } = await callAsync(db, 'GET', `/training/limits?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const limits = dig<{ concurrency: { limit: number; running: number } }>(res.json(), 'limits')
    expect(Object.keys(limits)).toEqual(['concurrency'])
    expect(limits.concurrency.limit).toBeGreaterThan(0)
    expect(limits.concurrency.running).toBeGreaterThanOrEqual(0)
  })

  it('observability usage returns the three-domain breakdown + advancedAccess gate', async () => {
    const { res } = await callAsync(db, 'GET', `/observability/usage?orgId=${ORG}`, { cookie })
    const data = peelEnvelope<{
      usage: { inference: { value: number; unit: string; count: number | null }; training: { value: number; unit: string; count: number | null }; storage: { value: number; unit: string; count: number | null } }
      advancedAccess: { granted: boolean }
    }>(res.json())
    expect(data.usage.inference.unit).toBe('cny')
    expect(data.usage.inference.value).toBeGreaterThan(0)
    expect(data.usage.inference.count).toBeGreaterThan(0)
    expect(data.usage.training.unit).toBe('cny')
    expect(data.usage.training.value).toBeGreaterThan(0)
    expect(data.usage.training.count).toBeGreaterThan(0)
    expect(data.usage.storage.unit).toBe('cny')
    expect(data.usage.storage.count).toBeNull()
    expect(data.advancedAccess.granted).toBe(true)
  })

  it('observability deployment status wraps {deployment:{…,name}}; the fetcher digs the bare status object', async () => {
    const { res } = await callAsync(db, 'GET', `/observability/deployments/dep_qwentest0000000000000?orgId=${ORG}`, { cookie })
    const dep = dig<{ deploymentId: string; name: string; state: string; health: string; gpuCount: number }>(res.json(), 'deployment')
    expect(dep?.deploymentId).toBe('dep_qwentest0000000000000')
    expect(dep?.name).toBeTruthy()
    expect(dep?.health).toBe('healthy')
  })
})

describe('inference billing lines', () => {
  it('GET /billing/inference/lines peels to the whole page object {lines,nextCursor,…}', async () => {
    const { res } = await callAsync(db, 'GET', `/billing/inference/lines?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const page = peelEnvelope<{
      lines: { id: string; kind: string; deploymentId: string; costCny: number; billedAt: string }[]
      nextCursor: string | null
      linesAvailableFrom: string
      snapshotTime: string
    }>(res.json())
    expect(Array.isArray(page.lines)).toBe(true)
    expect(page.lines.length).toBeGreaterThan(0)
    expect(page.lines.length).toBeLessThanOrEqual(100)
    expect(page.lines.every((l) => l.kind === 'request' || l.kind === 'occupancy_cycle')).toBe(true)
    expect(page.linesAvailableFrom).toBe('2026-09-15T00:00:00.000Z')
    expect(page.snapshotTime).toBeTruthy()
    expect(page.lines.every((l) => !('orgId' in l))).toBe(true)
    expect(page.lines.every((l) => !('gpuType' in l) && !('gpuCount' in l))).toBe(true)
    expect(page.lines.every((l) => !('billedGpuSeconds' in l))).toBe(true)
  })

  it('keyset walk: cursor + echoed snapshotTime pages through without overlap', async () => {
    const first = await callAsync(db, 'GET', `/billing/inference/lines?orgId=${ORG}&limit=50`, { cookie })
    const p1 = peelEnvelope<{ lines: { id: string }[]; nextCursor: string | null; snapshotTime: string }>(first.res.json())
    expect(p1.lines.length).toBe(50)
    expect(p1.nextCursor).toBeTruthy()
    const second = await callAsync(
      db,
      'GET',
      `/billing/inference/lines?orgId=${ORG}&limit=50&cursor=${encodeURIComponent(p1.nextCursor!)}&snapshotTime=${encodeURIComponent(p1.snapshotTime)}`,
      { cookie },
    )
    const p2 = peelEnvelope<{ lines: { id: string }[]; nextCursor: string | null }>(second.res.json())
    const seen = new Set(p1.lines.map((l) => l.id))
    expect(p2.lines.every((l) => !seen.has(l.id))).toBe(true)
    expect(p2.lines.every((l) => l.id > p1.nextCursor!)).toBe(true)
  })

  it('kind + deploymentId filters narrow the feed', async () => {
    const { res } = await callAsync(db, 'GET', `/billing/inference/lines?orgId=${ORG}&kind=occupancy_cycle`, { cookie })
    const page = peelEnvelope<{ lines: { kind: string; cycleId: string | null }[] }>(res.json())
    expect(page.lines.length).toBeGreaterThan(0)
    expect(page.lines.every((l) => l.kind === 'occupancy_cycle' && l.cycleId !== null)).toBe(true)

    const dep = await callAsync(db, 'GET', `/billing/inference/lines?orgId=${ORG}&deploymentId=dep_faileddemo00000000000`, { cookie })
    const depPage = peelEnvelope<{ lines: { deploymentId: string }[] }>(dep.res.json())
    expect(depPage.lines.length).toBeGreaterThan(0)
    expect(depPage.lines.every((l) => l.deploymentId === 'dep_faileddemo00000000000')).toBe(true)
  })

  it('bad kind → 400; window bounds apply on billedAt', async () => {
    const bad = await callAsync(db, 'GET', `/billing/inference/lines?orgId=${ORG}&kind=bogus`, { cookie })
    expect(bad.res.statusCode).toBe(400)

    const narrow = await callAsync(
      db,
      'GET',
      `/billing/inference/lines?orgId=${ORG}&startDate=${encodeURIComponent('2020-01-01T00:00:00.000Z')}&endDate=${encodeURIComponent('2020-01-02T00:00:00.000Z')}`,
      { cookie },
    )
    const page = peelEnvelope<{ lines: unknown[] }>(narrow.res.json())
    expect(page.lines.length).toBe(0)
  })
})

describe('eval run charges', () => {
  it('GET /billing/eval/charges wraps {charges} — the money and nothing else (#58/#61/#62)', async () => {
    const { res } = await callAsync(db, 'GET', `/billing/eval/charges?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const charges = dig<{ id: string | null; orgId: string; runId: string; chargedCny: number; partiallyCharged: boolean; createdAt: string }[]>(res.json(), 'charges')
    expect(Array.isArray(charges)).toBe(true)
    expect(charges.length).toBe(4)
    expect(charges[0]!.runId).toBe('evr_singledemo0000000000')
    const passCharge = charges.find((c) => c.runId === 'evr_passdemo00000000000')!
    expect(passCharge.chargedCny).toBeGreaterThan(0)
    expect(passCharge.id).toBeTruthy()
    expect(passCharge.partiallyCharged).toBe(false)
    const run = db.evalRuns.find((r) => r.id === passCharge.runId)!
    expect(passCharge.chargedCny).toBeCloseTo((run.candidateSummary?.chargedCny ?? 0) + (run.baseSummary?.chargedCny ?? 0), 4)
    const singleCharge = charges.find((c) => c.runId === 'evr_singledemo0000000000')!
    const singleRun = db.evalRuns.find((r) => r.id === singleCharge.runId)!
    expect(singleRun.baseSummary).toBeNull()
    expect(singleCharge.chargedCny).toBeCloseTo(singleRun.candidateSummary?.chargedCny ?? 0, 4)
    const failedCharge = charges.find((c) => c.runId === 'evr_faileddemo00000000000')!
    expect(failedCharge.id).toBeNull()
    expect(failedCharge.partiallyCharged).toBe(true)
    expect(failedCharge.chargedCny).toBeGreaterThan(0)
    const wire = JSON.stringify(charges)
    for (const word of ['gpuType', 'gpuSeconds', 'gpuCount', 'costCny', 'basis', 'atoms', 'throughput']) {
      expect(wire).not.toContain(word)
    }
  })

  it('a failed run whose legs never drew settles nothing', async () => {
    const failed = db.evalRuns.find((r) => r.id === 'evr_faileddemo00000000000')!
    failed.chargedCny = null
    failed.candidateSummary = null
    const { res } = await callAsync(db, 'GET', `/billing/eval/charges?orgId=${ORG}`, { cookie })
    const charges = dig<{ runId: string }[]>(res.json(), 'charges')
    expect(charges.some((c) => c.runId === 'evr_faileddemo00000000000')).toBe(false)
  })
})

describe('invoice requests', () => {
  const CONFIRMED = '2026090922001485701414001'
  const PENDING = '2026090922001485701414002'
  const INVOICED = '2026090922001485701414003'

  it('GET /billing/invoice-requests wraps {invoices} — fetcher digs the ledger array (seeded requested row renders)', async () => {
    const { res } = await callAsync(db, 'GET', `/billing/invoice-requests?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const invoices = dig<{ outTradeNo: string; status: string; amountCents: number | null; invoiceNumber: string | null }[]>(res.json(), 'invoices')
    expect(Array.isArray(invoices)).toBe(true)
    expect(invoices.length).toBe(1)
    expect(invoices[0]!.outTradeNo).toBe(INVOICED)
    expect(invoices[0]!.status).toBe('requested')
    expect(invoices[0]!.amountCents).toBeNull()
    expect(invoices[0]!.invoiceNumber).toBeNull()
  })

  it('POST peels ok({invoice}) to the bare ledger row (status requested, amount null until issued)', async () => {
    const { res } = await callAsync(db, 'POST', `/billing/invoice-requests?orgId=${ORG}`, {
      cookie,
      body: { outTradeNo: CONFIRMED, titleType: 'personal', title: 'Test User' },
    })
    expect(res.statusCode).toBe(200)
    const invoice = dig<{ outTradeNo: string; titleType: string; status: string; amountCents: number | null }>(res.json(), 'invoice')
    expect(invoice.outTradeNo).toBe(CONFIRMED)
    expect(invoice.titleType).toBe('personal')
    expect(invoice.status).toBe('requested')
    expect(invoice.amountCents).toBeNull()
  })

  it('POST error paths mirror invoicing.* codes: 404 unknown trade, 400 unsettled, 409 duplicate, 400 company-without-taxId', async () => {
    const post = async (body: Record<string, unknown>) => {
      const { res } = await callAsync(db, 'POST', `/billing/invoice-requests?orgId=${ORG}`, { cookie, body })
      return { status: res.statusCode, code: (res.json() as { error?: { code?: string } }).error?.code ?? '' }
    }
    expect(await post({ outTradeNo: 'no-such-trade', titleType: 'personal', title: 'x' })).toEqual({ status: 404, code: 'invoicing.TRADE_NOT_FOUND' })
    expect(await post({ outTradeNo: PENDING, titleType: 'personal', title: 'x' })).toEqual({ status: 400, code: 'invoicing.TRADE_NOT_CONFIRMED' })
    expect(await post({ outTradeNo: INVOICED, titleType: 'personal', title: 'x' })).toEqual({ status: 409, code: 'invoicing.INVOICE_ALREADY_REQUESTED' })
    expect(await post({ outTradeNo: CONFIRMED, titleType: 'company', title: 'ACME' })).toEqual({ status: 400, code: 'core.INVALID_ARGUMENT' })
  })
})

describe('contract settlement (ADR-0030)', () => {
  const TERMS_CONFIRMED = 'ord_termsconfirmed000000'
  const TERMS_PAST_DUE = 'ord_termspastdue000000'

  it('GET /orders wraps {orders}; fetcher digs the array — overdue is computed (40d-old terms order flags)', async () => {
    const { res } = await callAsync(db, 'GET', `/orders?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const orders = dig<{ id: string; state: string; overdue: boolean }[]>(res.json(), 'orders')
    expect(Array.isArray(orders)).toBe(true)
    expect(orders.length).toBe(4)
    expect(orders.find((o) => o.id === TERMS_PAST_DUE)?.overdue).toBe(true)
    expect(orders.find((o) => o.id === TERMS_CONFIRMED)?.overdue).toBe(false)
  })

  it('POST /orders requires no plan — the backend order schema carries neither plan nor reservationId', async () => {
    const { res } = await callAsync(db, 'POST', `/orders?orgId=${ORG}`, {
      cookie,
      body: { amountCents: 5_000_000, titleType: 'personal', title: '李四' },
    })
    expect(res.statusCode).toBe(201)
    const order = dig<Record<string, unknown>>(res.json(), 'order')
    expect(order).not.toHaveProperty('plan')
    expect(order).not.toHaveProperty('reservationId')
    expect(order.state).toBe('draft')
  })

  it('GET /balances wraps {balance} — fetcher digs the pooled row; {entries} digs to the ledger (credit+debit)', async () => {
    const { res } = await callAsync(db, 'GET', `/balances?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const bal = dig<{ id: string; balanceCents: number; overdue: boolean }>(res.json(), 'balance')
    expect(bal.id).toBe('bal_acme00000000000000')
    expect(bal.balanceCents).toBe(8_875_000)
    expect(bal.overdue).toBe(true)

    const { res: r2 } = await callAsync(db, 'GET', `/balances/${bal.id}/entries?orgId=${ORG}`, { cookie })
    const entries = dig<{ direction: string; meterKey: string | null; kind?: string }[]>(r2.json(), 'entries')
    expect(entries.length).toBe(3)
    expect(entries.some((e) => e.direction === 'debit' && e.meterKey === 'inference_gpu_seconds')).toBe(true)
    expect(entries.filter((e) => e.direction === 'credit').every((e) => e.kind === 'order-payment')).toBe(true)
  })

  it('operator-only routes are absent from the tenant mock surface', () => {
    const routes = allRoutes()
    expect(matchRoute(routes, 'POST', '/orders/ord_x/confirm')).toBeNull()
    expect(matchRoute(routes, 'POST', '/orders/ord_x/payments')).toBeNull()
    expect(matchRoute(routes, 'POST', '/licences')).toBeNull()
    expect(matchRoute(routes, 'POST', '/gpu/nodes/acquire')).toBeNull()
    expect(matchRoute(routes, 'GET', '/gpu/nodes/hnd_x/status')).toBeNull()
    expect(matchRoute(routes, 'POST', '/gpu/nodes/release')).toBeNull()
  })

  it('cancel confirmed → cancelled; cancelling a terminal order 409s', async () => {
    const { res } = await callAsync(db, 'POST', `/orders/${TERMS_CONFIRMED}/cancel?orgId=${ORG}`, { cookie })
    expect(dig<{ state: string }>(res.json(), 'order').state).toBe('cancelled')
    const { res: again } = await callAsync(db, 'POST', `/orders/${TERMS_CONFIRMED}/cancel?orgId=${ORG}`, { cookie })
    expect(again.statusCode).toBe(409)
  })
})

describe('storage usage metering (#92)', () => {
  const storageRow = (id: string, orgId: string, periodStart: string, chargeCny: number, storageBytes = 1) => ({
    id,
    orgId,
    periodStart,
    storageBytes,
    chargeCny,
    createdAt: periodStart,
  })

  it('storage totals aggregate strictly from storage records and keep tenant responses money-only', async () => {
    const startIso = '2020-01-01T00:00:00.000Z'
    const endIso = '2030-01-01T00:00:00.000Z'
    const expected = db.storageUsage
      .filter((r) => r.orgId === ORG)
      .reduce((s, r) => s + r.chargeCny, 0)
    expect(expected).toBeGreaterThan(0)

    const billing = await callAsync(
      db,
      'GET',
      `/billing/storage/usage?orgId=${ORG}&startDate=${encodeURIComponent(startIso)}&endDate=${encodeURIComponent(endIso)}`,
      { cookie },
    )
    expect(billing.res.statusCode).toBe(200)
    const billingUsage = peelEnvelope<{ usage: Record<string, unknown> }>(billing.res.json()).usage
    expect(billingUsage['value']).toBe(expected)
    expect(billingUsage['source']).toBe('raw')
    expect('gbHours' in billingUsage).toBe(false)
    expect('bytes' in billingUsage).toBe(false)

    const obs = await callAsync(
      db,
      'GET',
      `/observability/usage?orgId=${ORG}&startDate=${encodeURIComponent(startIso)}&endDate=${encodeURIComponent(endIso)}`,
      { cookie },
    )
    expect(obs.res.statusCode).toBe(200)
    const obsStorage = peelEnvelope<{ usage: { storage: Record<string, unknown> } }>(obs.res.json()).usage.storage
    expect(obsStorage['value']).toBe(expected)
    expect(obsStorage['unit']).toBe('cny')
    expect(obsStorage['source']).toBe('raw')
    expect(obsStorage['count']).toBeNull()
    expect('gbHours' in obsStorage).toBe(false)
  })

  it('storage totals remain stable across equivalent windows and do not change with inference usage', async () => {
    const now = db.now()
    const windowStart = new Date(now - 48 * 3600_000)
    const windowEnd = new Date(now)
    const startUtc = windowStart.toISOString()
    const endUtc = windowEnd.toISOString()
    const toOffset8 = (d: Date) => new Date(d.getTime() + 8 * 3600_000).toISOString().replace('Z', '+08:00')

    const q1 = await callAsync(
      db,
      'GET',
      `/billing/storage/usage?orgId=${ORG}&startDate=${encodeURIComponent(startUtc)}&endDate=${encodeURIComponent(endUtc)}`,
      { cookie },
    )
    const q2 = await callAsync(
      db,
      'GET',
      `/billing/storage/usage?orgId=${ORG}&from=${encodeURIComponent(toOffset8(windowStart))}&to=${encodeURIComponent(toOffset8(windowEnd))}`,
      { cookie },
    )
    const v1 = peelEnvelope<{ usage: { value: number } }>(q1.res.json()).usage.value
    const v2 = peelEnvelope<{ usage: { value: number } }>(q2.res.json()).usage.value
    expect(v1).toBeGreaterThan(0)
    expect(v2).toBe(v1)

    for (const r of db.usage) r.costCny *= 50
    db.usage.push({
      periodStart: new Date(now - 3600_000).toISOString(),
      periodEnd: new Date(now).toISOString(),
      qty: 999_999,
      costCny: 9999,
    })
    db.billingLines.length = 0

    const afterMutate = await callAsync(
      db,
      'GET',
      `/billing/storage/usage?orgId=${ORG}&startDate=${encodeURIComponent(startUtc)}&endDate=${encodeURIComponent(endUtc)}`,
      { cookie },
    )
    expect(peelEnvelope<{ usage: { value: number } }>(afterMutate.res.json()).usage.value).toBe(v1)

    db.usage.length = 0
    const afterClearInference = await callAsync(
      db,
      'GET',
      `/billing/storage/usage?orgId=${ORG}&startDate=${encodeURIComponent(startUtc)}&endDate=${encodeURIComponent(endUtc)}`,
      { cookie },
    )
    expect(peelEnvelope<{ usage: { value: number } }>(afterClearInference.res.json()).usage.value).toBe(v1)
  })

  it('storage totals depend only on in-window storage entries for the requested org', async () => {
    db.storageUsage.length = 0
    db.storageUsage.push(
      storageRow('sto_a', ORG, '2026-06-10T00:00:00.000Z', 1.25, 100 * 1024 ** 3),
      storageRow('sto_b', ORG, '2026-06-10T01:00:00.000Z', 2.5, 200 * 1024 ** 3),
      storageRow('sto_old', ORG, '2026-06-01T00:00:00.000Z', 9.99, 500 * 1024 ** 3),
      storageRow('sto_foreign', '99999999-9999-4999-8999-999999999999', '2026-06-10T00:30:00.000Z', 88.88, 999 * 1024 ** 3),
    )

    const { res } = await callAsync(
      db,
      'GET',
      `/billing/storage/usage?orgId=${ORG}&startDate=${encodeURIComponent('2026-06-10T00:00:00.000Z')}&endDate=${encodeURIComponent('2026-06-10T23:59:59.000Z')}`,
      { cookie },
    )
    expect(res.statusCode).toBe(200)
    expect(peelEnvelope<{ usage: { value: number } }>(res.json()).usage.value).toBe(3.75)
  })

  it('storage windows are half-open and preserve numeric precision', async () => {
    db.storageUsage.length = 0
    db.storageUsage.push(
      storageRow('sto_precise_a', ORG, '2026-06-10T00:00:00.000Z', 0.000001),
      storageRow('sto_precise_b', ORG, '2026-06-10T01:00:00.000Z', 0.000002),
      storageRow('sto_at_end', ORG, '2026-06-10T02:00:00.000Z', 99),
    )

    const { res } = await callAsync(
      db,
      'GET',
      `/billing/storage/usage?orgId=${ORG}&startDate=${encodeURIComponent('2026-06-10T00:00:00.000Z')}&endDate=${encodeURIComponent('2026-06-10T02:00:00.000Z')}`,
      { cookie },
    )
    expect(res.statusCode).toBe(200)
    expect(peelEnvelope<{ usage: { value: number } }>(res.json()).usage.value).toBe(0.000003)
  })
})
