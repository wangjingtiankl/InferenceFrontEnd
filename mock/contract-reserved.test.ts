// Contract tests (reserved endpoints slice — split from contract-deploy.test.ts,
// ADR-0052 / #47): the MENU face, the quote, the purchase, the renewal and the
// BILLING price table. Every mock response must survive the frontend's own
// standard envelope peel, then yield the documented key the matching resource
// fetcher digs.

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

  it('GET /deployments/reserved/options answers the MENU — rungs only, no price and no machine fact', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(
      db,
      'GET',
      `/deployments/reserved/options?orgId=${ORG}&modelId=${MEASURED.modelId}&versionId=${MEASURED.versionId}`,
      { cookie },
    )
    expect(res.statusCode).toBe(200)
    const menu = peelEnvelope<{
      sellable: boolean
      speeds: { speedTps: number; contexts: { contextLength: number; peakConcurrency: number[] }[] }[]
    }>(res.json())
    expect(menu.sellable).toBe(true)
    expect(menu.speeds.length).toBeGreaterThan(0)
    const speed = menu.speeds[0]!
    const context = speed.contexts[0]!
    expect(context.peakConcurrency.length).toBeGreaterThan(0)
    // A rung the menu publishes is a rung the quote can price — the menu
    // never offers a triple the quote refuses.
    const quoted = await quote(db, cookie, {
      modelId: MEASURED.modelId,
      versionId: MEASURED.versionId,
      speedTps: speed.speedTps,
      contextLength: context.contextLength,
      peakConcurrency: context.peakConcurrency[0]!,
    })
    expect(quoted.res.statusCode).toBe(200)
    expect(sellableQuote(quoted.body).sellable).toBe(true)
    // The menu carries no price and no machine fact: the quote is where the
    // price lives, and the machine stays invisible.
    const raw = JSON.stringify(menu)
    expect(raw).not.toMatch(/price|cents/i)
    expect(raw).not.toMatch(/gpu|vram|band|tensor|pipeline/i)
  })

  it('GET /deployments/reserved/options answers an EMPTY menu with the REFUSAL PACKET — 暂不可售 is a body, not an error', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(
      db,
      'GET',
      `/deployments/reserved/options?orgId=${ORG}&modelId=${UNMEASURED.modelId}&versionId=${UNMEASURED.versionId}`,
      { cookie },
    )
    expect(res.statusCode).toBe(200)
    const menu = peelEnvelope<{
      sellable: boolean
      speeds: unknown[]
      reasons?: { code: string; detail: string }[]
      alternatives?: { kind: string; params: Declaration }[]
    }>(res.json())
    expect(menu.sellable).toBe(false)
    expect(menu.speeds).toEqual([])
    // The platform RENDERS the refusal (ADR-0052 §#60): the console draws
    // the packet, it never composes one of its own.
    expect(menu.reasons?.map((reason) => reason.code)).toContain('no_measurement')
    // The counterfactuals are one-click declarations — the measured sibling
    // is the way out of "nothing measured for this checkpoint".
    expect(menu.alternatives?.map((alternative) => alternative.kind)).toContain('other_version')
    expect(menu.alternatives?.[0]?.params.versionId).toBe(MEASURED.versionId)
    // The packet carries no price and no machine fact, exactly like the
    // sellable menu.
    const raw = JSON.stringify(menu)
    expect(raw).not.toMatch(/price|cents/i)
    expect(raw).not.toMatch(/gpu|vram|band|tensor|pipeline/i)
  })

  it('GET /deployments/reserved/options 404s another org\'s version', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(
      db,
      'GET',
      `/deployments/reserved/options?orgId=${ORG}&modelId=mdl_other000000000000000000&versionId=ver_other0000000000000000`,
      { cookie },
    )
    expect(res.statusCode).toBe(404)
    expect(errorCode(res)).toBe('model-registry.MODEL_NOT_FOUND')
  })

  it('the reserved routes are wired, including the billing price table', () => {
    const routes = allRoutes()
    expect(matchRoute(routes, 'GET', '/deployments/reserved/options')?.route.pattern).toBe('/deployments/reserved/options')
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
