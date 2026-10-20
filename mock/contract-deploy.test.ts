// Contract tests (deployment slice — split from contract.test.ts, #37): every
// mock response must survive the frontend's own standard envelope peel, then
// yield the documented key the matching resource fetcher digs.

import { describe, expect, it } from 'vitest'
import { peelEnvelope } from '../src/lib/transport'
import { callAsync, makeDb, demoCookie, ORG, dig, type FakeRes } from './testkit'
import { matchRoute } from './router.js'
import { allRoutes } from './server.js'
import type { Db } from './rows.js'

/** The error code of a failed mock answer — the SaasKit error envelope is
 *  `{success:false, error:{code,message}}`, read with a runtime check. */
function errorCode(res: FakeRes): string {
  const body = res.json()
  if (typeof body !== 'object' || body === null || !('error' in body)) return ''
  const error = body.error
  if (typeof error !== 'object' || error === null || !('code' in error)) return ''
  return typeof error.code === 'string' ? error.code : ''
}

describe('serverless (ADR-0041)', () => {
  it('POST /sizing/serverless-estimate answers {estimate} with the four-field view', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/sizing/serverless-estimate?orgId=${ORG}`, {
      cookie,
      body: { detection: { family: 'qwen', parameterCount: 8, confidence: 'high' }, slo: { ttftSensitive: true, concurrency: 1 } },
    })
    expect(res.statusCode).toBe(200)
    const est = dig<{ estimatedTps: number; ttftTier: string; tokenPriceCnyPerMTokens: number; status: string; warnings: string[] }>(res.json(), 'estimate')
    expect(est.estimatedTps).toBe(100) // ~800/8B tokens/s single-stream
    expect(est.ttftTier).toBe('low-latency')
    expect(est.tokenPriceCnyPerMTokens).toBeGreaterThan(0)
    expect(est.status).toBe('ready')
    expect(Array.isArray(est.warnings)).toBe(true)
  })

  it('POST /deployments/serverless creates a pollable metered row; unknown version → 200 pending/needs_attention; a *soldout* model → pending/queuing', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const created = await callAsync(db, 'POST', `/deployments/serverless?orgId=${ORG}`, {
      cookie,
      body: { modelId: 'mdl_qwentest000000000000000', versionId: 'ver_qwenv10000000000000000', name: 'sl-wizard' },
    })
    expect(created.res.statusCode).toBe(200)
    // Flat ServerlessDeployResponse — no wrapper key.
    const okRes = peelEnvelope<{ deploymentId: string; estimatedTps: number; ttftTier: string; tokenPriceCnyPerMTokens: number; status: string; warnings: string[] }>(created.res.json())
    expect(okRes.status).toBe('ready')
    expect(okRes.estimatedTps).toBeGreaterThan(0)
    expect(okRes.deploymentId).not.toBe('pending')
    // The created row is pollable and carries the ADR-0041 billing surface.
    const list = await callAsync(db, 'GET', `/deployments?orgId=${ORG}`, { cookie })
    const rows = dig<{ name: string; billingMode: string; keepWarm: boolean; reservedUntil: string | null }[]>(list.res.json(), 'deployments')
    const row = rows.find((d) => d.name === 'sl-wizard')!
    expect(row.billingMode).toBe('metered')
    expect(row.keepWarm).toBe(false)
    expect(row.reservedUntil).toBeNull()

    const missing = await callAsync(db, 'POST', `/deployments/serverless?orgId=${ORG}`, {
      cookie,
      body: { modelId: 'mdl_qwentest000000000000000', versionId: 'ver_nope0000000000000000' },
    })
    expect(missing.res.statusCode).toBe(200)
    const pending = peelEnvelope<{ deploymentId: string; status: string }>(missing.res.json())
    expect(pending.deploymentId).toBe('pending')
    expect(pending.status).toBe('needs_attention')

    // Demo trigger: a model named *soldout* maps NO_CAPACITY to queuing — no row.
    const modelRes = await callAsync(db, 'POST', `/models?orgId=${ORG}`, { cookie, body: { name: 'qwen-soldout-demo' } })
    const model = dig<{ id: string }>(modelRes.res.json(), 'model')
    const verRes = await callAsync(db, 'POST', `/models/${model!.id}/versions?orgId=${ORG}`, {
      cookie,
      body: { manifestUri: `models/x/1/manifest.json`, tag: 'v1' },
    })
    const version = dig<{ id: string }>(verRes.res.json(), 'version')
    const soldout = await callAsync(db, 'POST', `/deployments/serverless?orgId=${ORG}`, {
      cookie,
      body: { modelId: model!.id, versionId: version!.id },
    })
    expect(soldout.res.statusCode).toBe(200)
    const queued = peelEnvelope<{ deploymentId: string; status: string }>(soldout.res.json())
    expect(queued.deploymentId).toBe('pending')
    expect(queued.status).toBe('queuing')
  })

  it('GET /deployments/metered-eligibility answers {meteredCreateAllowed:false} — the tenant view the wizard hides metered on (ADR-0041)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/deployments/metered-eligibility?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    // Bare boolean wrapper — no keyed dig; fetchMeteredEligibility reads the field directly.
    const elig = peelEnvelope<{ meteredCreateAllowed: boolean }>(res.json())
    expect(elig.meteredCreateAllowed).toBe(false)
  })
})

describe('deployment timeline', () => {
  it('GET /deployments/:id/timeline peels to {state, events[]} with deployments.deployment.* kinds', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/deployments/dep_qwentest0000000000000/timeline?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    // apiFetch peels {success,data:{state,…,events}} → the whole bare object
    // (multi-field payload passes the envelope peel through verbatim).
    const tl = peelEnvelope<{ state: string; createdAt: string; updatedAt: string; events: { kind: string; at: string; cause?: string }[] }>(res.json())
    expect(tl.state).toBe('ready')
    expect(Array.isArray(tl.events)).toBe(true)
    expect(tl.events.length).toBeGreaterThan(0)
    expect(tl.events.every((e) => e.kind.startsWith('deployments.deployment.'))).toBe(true)
    expect(tl.events.some((e) => e.kind === 'deployments.deployment.created')).toBe(true)
    expect(tl.events.some((e) => e.kind === 'deployments.deployment.ready')).toBe(true)
  })

  it('failed-demo timeline carries the failure block + a .failed event cause', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/deployments/dep_faileddemo00000000000/timeline?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const tl = peelEnvelope<{ state: string; failure?: { code?: string; cause?: string; logTail?: string }; events: { kind: string; cause?: string }[] }>(res.json())
    expect(tl.state).toBe('failed')
    expect(tl.failure?.code).toBe('deployment-lifecycle.RUNTIME_LOAD_FAILED')
    expect(tl.events.some((e) => e.kind === 'deployments.deployment.failed' && !!e.cause)).toBe(true)
  })

  it('unknown deployment → 404 deployment-lifecycle.DEPLOYMENT_NOT_FOUND', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/deployments/dep_nosuch00000000000000/timeline?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(404)
    expect(errorCode(res)).toBe('deployment-lifecycle.DEPLOYMENT_NOT_FOUND')
  })
})

// The reserved path (ADR-0052 ticket #47): the quote answers 200 in BOTH
// cases, the handle IS the idempotency key, and the deployment entity is a
// purchase PROMISE — never a machine.
describe('reserved endpoints (ADR-0052 / #47)', () => {
  type Declaration = {
    modelId: string
    versionId: string
    speedTps: number
    contextLength: number
    peakConcurrency: number
  }
  type Tier = { duration: string; priceCents: number; availability: string }
  type Sellable = {
    sellable: true
    handle: string
    expiresAt: string
    echo: Declaration
    tiers: Tier[]
    warnings: string[]
  }
  type Unsellable = {
    sellable: false
    reasons: { code: string; detail: string }[]
    alternatives: { kind: string; params: Declaration }[]
  }
  type Purchase = {
    deployment: {
      id: string
      state: string
      billingMode: string
      keepWarm: boolean
      reservedUntil: string | null
      declaredSpec: { speedTps: number; contextLength: number; peakConcurrency: number } | null
      reservedDuration: string | null
    }
    paidCents: number
    reservedUntil: string
    duration: string
  }
  type WireDeployment = Record<string, unknown>

  /** The measured seeded version — its detection ran, so the platform can
   *  promise for it. */
  const MEASURED = { modelId: 'mdl_qwentest000000000000000', versionId: 'ver_qwenv10000000000000000' }
  /** The second seeded version — still `validating`, nothing measured yet. */
  const UNMEASURED = { modelId: 'mdl_qwentest000000000000000', versionId: 'ver_qwenv20000000000000000' }

  /** Narrow the quote union on its discriminant — a sale and a refusal are
   *  different bodies. */
  function sellableQuote(body: Sellable | Unsellable): Sellable {
    if (!body.sellable) throw new Error(`expected a sellable quote, got: ${body.reasons.map((r) => r.code).join(', ')}`)
    return body
  }
  function unsellableQuote(body: Sellable | Unsellable): Unsellable {
    if (body.sellable) throw new Error('expected an unsellable quote')
    return body
  }

  async function quote(db: Db, cookie: Record<string, string>, body: Declaration) {
    const { res } = await callAsync(db, 'POST', `/deployments/reserved/quote?orgId=${ORG}`, { cookie, body })
    return { res, body: peelEnvelope<Sellable | Unsellable>(res.json()) }
  }

  it('POST /deployments/reserved/quote answers 200 with a sellable body — the ladder rungs, four tiers, one handle', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res, body } = await quote(db, cookie, { ...MEASURED, speedTps: 100, contextLength: 8192, peakConcurrency: 8 })
    expect(res.statusCode).toBe(200)
    const sellable = sellableQuote(body)
    expect(sellable.sellable).toBe(true)
    expect(typeof sellable.handle).toBe('string')
    expect(sellable.handle.length).toBeGreaterThan(0)
    expect(Number.isNaN(Date.parse(sellable.expiresAt))).toBe(false)
    // The echo carries the RUNGS the platform priced — a declared 100 tok/s is
    // sold as the 128 rung.
    expect(sellable.echo).toEqual({ ...MEASURED, speedTps: 128, contextLength: 8192, peakConcurrency: 8 })
    // Exactly four tiers, day → week → month → quarter.
    expect(sellable.tiers.map((t) => t.duration)).toEqual(['day', 'week', 'month', 'quarter'])
    expect(sellable.tiers.every((t) => t.priceCents > 0)).toBe(true)
    expect(sellable.tiers.every((t) => ['available', 'warmup_required', 'unavailable'].includes(t.availability))).toBe(true)
    expect(sellable.warnings).toEqual([])
  })

  it('POST /deployments/reserved/quote answers 200 with an UNSELLABLE body — a named reason and only feasible alternatives', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    // Nothing has been measured for the `validating` version → no_measurement.
    const { res, body } = await quote(db, cookie, { ...UNMEASURED, speedTps: 128, contextLength: 8192, peakConcurrency: 8 })
    expect(res.statusCode).toBe(200)
    const refusal = unsellableQuote(body)
    expect(refusal.sellable).toBe(false)
    expect(refusal.reasons.map((r) => r.code)).toEqual(['no_measurement'])
    expect(refusal.reasons[0]!.detail.length).toBeGreaterThan(0)
    // The one counterfactual: the sibling version that HAS been measured.
    expect(refusal.alternatives).toHaveLength(1)
    const alternative = refusal.alternatives[0]!
    expect(alternative.kind).toBe('other_version')
    expect(alternative.params).toEqual({ ...MEASURED, speedTps: 128, contextLength: 8192, peakConcurrency: 8 })
    // A counterfactual is SOLVED before it is offered: re-quoting it sells.
    const again = await quote(db, cookie, alternative.params)
    expect(sellableQuote(again.body).sellable).toBe(true)
  })

  it('POST /deployments/reserved/quote refuses an over-limit declaration with a lower_speed counterfactual that sells', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res, body } = await quote(db, cookie, { ...MEASURED, speedTps: 8192, contextLength: 8192, peakConcurrency: 8 })
    expect(res.statusCode).toBe(200)
    const refusal = unsellableQuote(body)
    expect(refusal.sellable).toBe(false)
    expect(refusal.reasons.map((r) => r.code)).toEqual(['over_limit'])
    expect(refusal.alternatives).toHaveLength(1)
    const alternative = refusal.alternatives[0]!
    expect(alternative.kind).toBe('lower_speed')
    expect(alternative.params.speedTps).toBe(4096)
    // The counterfactual is feasible — the console never gets a dead button.
    const again = await quote(db, cookie, alternative.params)
    expect(sellableQuote(again.body).sellable).toBe(true)
  })

  it('POST /deployments/reserved consumes the handle exactly once — the replay returns the same deployment and debits once', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const project = await callAsync(db, 'POST', `/projects?orgId=${ORG}`, { cookie, body: { name: 'reserved-demo' } })
    const projectId = dig<{ id: string }>(project.res.json(), 'project').id
    const quoted = sellableQuote((await quote(db, cookie, { ...MEASURED, speedTps: 128, contextLength: 8192, peakConcurrency: 8 })).body)

    const bought = await callAsync(db, 'POST', `/deployments/reserved?orgId=${ORG}`, {
      cookie,
      body: { handle: quoted.handle, duration: 'month', name: 'reserved-1', projectId },
    })
    expect(bought.res.statusCode).toBe(200)
    const receipt = peelEnvelope<Purchase>(bought.res.json())
    expect(receipt.duration).toBe('month')
    expect(receipt.paidCents).toBe(quoted.tiers.find((t) => t.duration === 'month')!.priceCents)
    // 付款即启动: the purchase STARTS the endpoint — the row never waits in
    // `creating` for a client PATCH {action:'start'}.
    expect(receipt.deployment.state).toBe('provisioning')
    expect(receipt.deployment.state).not.toBe('creating')
    expect(receipt.deployment.billingMode).toBe('prepaid')
    expect(receipt.deployment.keepWarm).toBe(true)
    expect(receipt.deployment.declaredSpec).toEqual({
      speedTps: quoted.echo.speedTps,
      contextLength: quoted.echo.contextLength,
      peakConcurrency: quoted.echo.peakConcurrency,
    })
    expect(receipt.deployment.reservedDuration).toBe('month')
    expect(receipt.reservedUntil).toBe(receipt.deployment.reservedUntil)
    const debits = () => db.contractBalanceEntries.filter((e) => e.meterKey === 'reserved_endpoint')
    expect(debits()).toHaveLength(1)

    // The replay: same handle, same duration, same name → the ORIGINAL
    // deployment, and no second debit.
    const replay = await callAsync(db, 'POST', `/deployments/reserved?orgId=${ORG}`, {
      cookie,
      body: { handle: quoted.handle, duration: 'month', name: 'reserved-1', projectId },
    })
    expect(replay.res.statusCode).toBe(200)
    const replayed = peelEnvelope<Purchase>(replay.res.json())
    expect(replayed.deployment.id).toBe(receipt.deployment.id)
    expect(replayed.paidCents).toBe(receipt.paidCents)
    expect(replayed.reservedUntil).toBe(receipt.reservedUntil)
    expect(debits()).toHaveLength(1)
  })

  it('POST /deployments/reserved refuses a DRIFTED replay with deployment-lifecycle.RESERVED_QUOTE_CONSUMED', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const quoted = sellableQuote((await quote(db, cookie, { ...MEASURED, speedTps: 128, contextLength: 8192, peakConcurrency: 8 })).body)
    const bought = await callAsync(db, 'POST', `/deployments/reserved?orgId=${ORG}`, {
      cookie,
      body: { handle: quoted.handle, duration: 'month', name: 'reserved-1' },
    })
    expect(bought.res.statusCode).toBe(200)

    const driftedDuration = await callAsync(db, 'POST', `/deployments/reserved?orgId=${ORG}`, {
      cookie,
      body: { handle: quoted.handle, duration: 'week', name: 'reserved-1' },
    })
    expect(driftedDuration.res.statusCode).toBe(409)
    expect(errorCode(driftedDuration.res)).toBe('deployment-lifecycle.RESERVED_QUOTE_CONSUMED')

    const driftedName = await callAsync(db, 'POST', `/deployments/reserved?orgId=${ORG}`, {
      cookie,
      body: { handle: quoted.handle, duration: 'month', name: 'reserved-2' },
    })
    expect(driftedName.res.statusCode).toBe(409)
    expect(errorCode(driftedName.res)).toBe('deployment-lifecycle.RESERVED_QUOTE_CONSUMED')
  })

  it('POST /deployments/reserved refuses an unknown handle with deployment-lifecycle.RESERVED_QUOTE_EXPIRED', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/deployments/reserved?orgId=${ORG}`, {
      cookie,
      body: { handle: '01JQUOTEUNKNOWN00000000000000', duration: 'month', name: 'reserved-1' },
    })
    expect(res.statusCode).toBe(409)
    expect(errorCode(res)).toBe('deployment-lifecycle.RESERVED_QUOTE_EXPIRED')
  })

  it('POST /deployments/:id/renew extends the window on a CAS base and debits it once', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const quoted = sellableQuote((await quote(db, cookie, { ...MEASURED, speedTps: 128, contextLength: 8192, peakConcurrency: 8 })).body)
    const bought = await callAsync(db, 'POST', `/deployments/reserved?orgId=${ORG}`, {
      cookie,
      body: { handle: quoted.handle, duration: 'month', name: 'reserved-1' },
    })
    const receipt = peelEnvelope<Purchase>(bought.res.json())
    const debits = () => db.contractBalanceEntries.filter((e) => e.meterKey === 'reserved_endpoint')

    const renewed = await callAsync(db, 'POST', `/deployments/${receipt.deployment.id}/renew?orgId=${ORG}`, {
      cookie,
      body: { duration: 'month', expectedReservedUntil: receipt.reservedUntil },
    })
    expect(renewed.res.statusCode).toBe(200)
    const renewal = peelEnvelope<Purchase>(renewed.res.json())
    expect(renewal.paidCents).toBe(receipt.paidCents)
    expect(Date.parse(renewal.reservedUntil)).toBeGreaterThan(Date.parse(receipt.reservedUntil))
    // The renewal is more time bought: the wallet paid it.
    expect(debits()).toHaveLength(2)

    // The CAS base is the idempotency key: a stale base refuses BEFORE its
    // debit, so the same order is never billed twice.
    const stale = await callAsync(db, 'POST', `/deployments/${receipt.deployment.id}/renew?orgId=${ORG}`, {
      cookie,
      body: { duration: 'month', expectedReservedUntil: receipt.reservedUntil },
    })
    expect(stale.res.statusCode).toBe(409)
    expect(errorCode(stale.res)).toBe('deployment-lifecycle.RESERVATION_CONFLICT')
    expect(debits()).toHaveLength(2)
  })

  it("GET /deployments/:id/reserved-price answers the quote's own tiers — preview ≡ bill", async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const quoted = sellableQuote((await quote(db, cookie, { ...MEASURED, speedTps: 128, contextLength: 8192, peakConcurrency: 8 })).body)
    const bought = await callAsync(db, 'POST', `/deployments/reserved?orgId=${ORG}`, {
      cookie,
      body: { handle: quoted.handle, duration: 'month', name: 'reserved-1' },
    })
    const receipt = peelEnvelope<Purchase>(bought.res.json())

    const { res } = await callAsync(db, 'GET', `/deployments/${receipt.deployment.id}/reserved-price?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const table = peelEnvelope<{ tiers: Tier[] }>(res.json())
    expect(table.tiers.map((t) => t.duration)).toEqual(['day', 'week', 'month', 'quarter'])
    expect(table.tiers).toEqual(quoted.tiers)
    // The month tier the renewal would debit is the quoted one.
    expect(table.tiers.find((t) => t.duration === 'month')!.priceCents).toBe(receipt.paidCents)

    const missing = await callAsync(db, 'GET', `/deployments/dep_nosuch00000000000000/reserved-price?orgId=${ORG}`, { cookie })
    expect(missing.res.statusCode).toBe(404)
    // A metered row is not a reserved endpoint.
    const metered = await callAsync(db, 'GET', `/deployments/dep_qwentest0000000000000/reserved-price?orgId=${ORG}`, { cookie })
    expect(metered.res.statusCode).toBe(409)
  })

  it('a deployment response carries the PROMISE and no machine field', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const listed = await callAsync(db, 'GET', `/deployments?orgId=${ORG}`, { cookie })
    const rows = dig<WireDeployment[]>(listed.res.json(), 'deployments')
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(row).not.toHaveProperty('gpuType')
      expect(row).not.toHaveProperty('gpuCount')
      expect(row).not.toHaveProperty('tensorParallelSize')
      expect(row).not.toHaveProperty('pipelineParallelSize')
      expect(row).not.toHaveProperty('runtimeConfig')
      expect(row).not.toHaveProperty('idleTimeoutSeconds')
      // A row bought before the promise contract promises nothing.
      expect(row.declaredSpec).toBeNull()
      expect(row.reservedDuration).toBeNull()
    }

    const quoted = sellableQuote((await quote(db, cookie, { ...MEASURED, speedTps: 128, contextLength: 8192, peakConcurrency: 8 })).body)
    const bought = await callAsync(db, 'POST', `/deployments/reserved?orgId=${ORG}`, {
      cookie,
      body: { handle: quoted.handle, duration: 'week', name: 'reserved-1' },
    })
    const receipt = peelEnvelope<Purchase>(bought.res.json())
    expect(receipt.deployment).not.toHaveProperty('gpuType')
    expect(receipt.deployment).not.toHaveProperty('gpuCount')
    expect(receipt.deployment).not.toHaveProperty('runtimeConfig')

    const fetched = await callAsync(db, 'GET', `/deployments/${receipt.deployment.id}?orgId=${ORG}`, { cookie })
    const row = dig<WireDeployment>(fetched.res.json(), 'deployment')
    expect(row).not.toHaveProperty('gpuType')
    expect(row).not.toHaveProperty('idleTimeoutSeconds')
    expect(row.declaredSpec).toEqual({
      speedTps: quoted.echo.speedTps,
      contextLength: quoted.echo.contextLength,
      peakConcurrency: quoted.echo.peakConcurrency,
    })
    expect(row.reservedDuration).toBe('week')
  })

  it('the billing price table answers bands × tiers, and an unpriced card is a 400', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/deployments/reserved/packages?orgId=${ORG}&gpuCount=1`, { cookie })
    expect(res.statusCode).toBe(200)
    const page = peelEnvelope<{ gpuCount: number; packages: { gpuBand: string; duration: string; seconds: number; multiplier: number; priceCents: number }[] }>(res.json())
    expect(page.packages.length).toBeGreaterThan(0)
    const durations = [...new Set(page.packages.map((p) => p.duration))]
    expect(durations).toEqual(['day', 'week', 'month', 'quarter'])
    for (const p of page.packages) {
      expect(p.priceCents).toBeGreaterThan(0)
      expect(p.seconds).toBeGreaterThan(0)
      expect(p.multiplier).toBeGreaterThan(0)
    }
    // An unknown card is a 400, never an empty list (the backend's rule).
    const bad = await callAsync(db, 'GET', `/deployments/reserved/packages?orgId=${ORG}&gpuType=NOPE-1G`, { cookie })
    expect(bad.res.statusCode).toBe(400)
  })

  it('the reserved routes are wired, including the billing price table', () => {
    const routes = allRoutes()
    expect(matchRoute(routes, 'POST', '/deployments/reserved/quote')?.route.pattern).toBe('/deployments/reserved/quote')
    expect(matchRoute(routes, 'POST', '/deployments/reserved')?.route.pattern).toBe('/deployments/reserved')
    expect(matchRoute(routes, 'GET', '/deployments/dep_x/reserved-price')?.route.pattern).toBe('/deployments/:deploymentId/reserved-price')
    expect(matchRoute(routes, 'POST', '/deployments/dep_x/renew')?.route.pattern).toBe('/deployments/:deploymentId/renew')
    // The BILLING price table survives (#41, #47 §五): it backs the billing
    // band rows, which the deployment-surface round does not own.
    expect(matchRoute(routes, 'GET', '/deployments/reserved/packages')?.route.pattern).toBe('/deployments/reserved/packages')
  })

  it('the metered sizing routes are GONE from the console contract', () => {
    // The deploy path is reserved-only: the console never sizes a machine and
    // never asks for a monthly card-hour quote. The only sizing route left is
    // the serverless estimate — a tenant-visible surface.
    const routes = allRoutes()
    const sizingPatterns = routes.map((r) => r.pattern).filter((p) => p.startsWith('/sizing'))
    expect(sizingPatterns).toEqual(['/sizing/serverless-estimate'])
    expect(matchRoute(routes, 'POST', '/deployments/serverless')?.route.pattern).toBe('/deployments/serverless')
  })
})
