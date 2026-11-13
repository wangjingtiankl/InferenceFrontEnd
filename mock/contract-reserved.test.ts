// Contract tests (reserved endpoints slice — split from contract-deploy.test.ts,
// ADR-0052 / #47): the MENU face, the quote, the purchase, the renewal and the
// BILLING price table. Every mock response must survive the frontend's own
// standard envelope peel, then yield the documented key the matching resource
// fetcher digs.

import { beforeEach, describe, expect, it } from 'vitest'
import { peelEnvelope } from '../src/lib/transport'
import { callAsync, makeDb, demoCookie, ORG, dig, errorCode } from './testkit'
import { matchRoute } from './router.js'
import { allRoutes } from './server.js'
import type { Db } from './rows.js'

let db: Db
let cookie: Record<string, string>

beforeEach(async () => {
  db = makeDb().db
  cookie = await demoCookie(db)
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
    startupClass: 'hot' | 'cold'
    startupEstimate: {
      samples: number
      p90Ms: number | null
      observedMinMs: number | null
      observedMaxMs: number | null
      provenance: string
    } | null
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
   *  promise for it. 0.6B: the mock publishes the measured interval. */
  const MEASURED = { modelId: 'mdl_qwentest000000000000000', versionId: 'ver_qwenv10000000000000000' }
  /** The second seeded version — still `validating`, nothing measured yet. */
  const UNMEASURED = { modelId: 'mdl_qwentest000000000000000', versionId: 'ver_qwenv20000000000000000' }
  /** A hub-pinned 0.6B version — the mock's stand-in for the hot class. */
  const HUB = { modelId: 'mdl_hubqwen00000000000000', versionId: 'ver_hubv1default00000000' }
  /** An 8B version — its band has no measured cold starts in the mock. */
  const LLAMA = { modelId: 'mdl_llamademo0000000000000', versionId: 'ver_llamav100000000000000' }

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
    expect(sellable.tiers.every((t) => t.availability === 'available')).toBe(true)
    expect(sellable.warnings).toEqual([])
    // ADR-0082 decisions 7/8 — the first load's class and band window. The
    // 0.6B upload is cold and below the sample floor: interval only, no ETA.
    expect(sellable.startupClass).toBe('cold')
    expect(sellable.startupEstimate).toMatchObject({
      samples: 3,
      p90Ms: null,
      provenance: 'measured',
    })
    expect(sellable.startupEstimate).not.toHaveProperty('estimatedReadyAt')
  })

  it('quote publishes both startup shapes and the honest null (gh #76)', async () => {
    // The percentile branch: a hub-pinned version is the mock's hot stand-in,
    // and its 0.6B band carries enough samples for a P90.
    const hub = sellableQuote((await quote(db, cookie, { ...HUB, speedTps: 64, contextLength: 2048, peakConcurrency: 1 })).body)
    expect(hub.startupClass).toBe('hot')
    expect(hub.startupEstimate).toMatchObject({ p90Ms: 285_000, provenance: 'derived' })

    // No samples for this band — the quote answers null, never a fallback.
    const llama = sellableQuote((await quote(db, cookie, { ...LLAMA, speedTps: 64, contextLength: 2048, peakConcurrency: 1 })).body)
    expect(llama.startupClass).toBe('cold')
    expect(llama.startupEstimate).toBeNull()
  })

  it('POST /deployments/reserved/quote answers 200 with an UNSELLABLE body — a named reason and only feasible alternatives', async () => {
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

  it('POST /deployments/reserved/quote refuses a concurrency-bound declaration with a lower_concurrency counterfactual that sells', async () => {
    // The promise is per-stream AT the declared concurrency (ADR-0072), so a
    // concurrency above the ladder's top rung is answered with the rung the
    // platform did measure — not with nothing.
    const { res, body } = await quote(db, cookie, { ...MEASURED, speedTps: 128, contextLength: 8192, peakConcurrency: 128 })
    expect(res.statusCode).toBe(200)
    const refusal = unsellableQuote(body)
    expect(refusal.reasons.map((r) => r.code)).toEqual(['over_limit'])
    expect(refusal.alternatives).toHaveLength(1)
    const alternative = refusal.alternatives[0]!
    expect(alternative.kind).toBe('lower_concurrency')
    expect(alternative.params.peakConcurrency).toBe(64)
    // The counterfactual is feasible — the console never gets a dead button.
    const again = await quote(db, cookie, alternative.params)
    expect(sellableQuote(again.body).sellable).toBe(true)
  })

  it('POST /deployments/reserved consumes the handle exactly once — the replay returns the same deployment and debits once', async () => {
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
    const { res } = await callAsync(db, 'POST', `/deployments/reserved?orgId=${ORG}`, {
      cookie,
      body: { handle: '01JQUOTEUNKNOWN00000000000000', duration: 'month', name: 'reserved-1' },
    })
    expect(res.statusCode).toBe(409)
    expect(errorCode(res)).toBe('deployment-lifecycle.RESERVED_QUOTE_EXPIRED')
  })

  it('POST /deployments/reserved debits the prepaid balance by the tier price — the wallet pays for the endpoint', async () => {
    const quoted = sellableQuote((await quote(db, cookie, { ...MEASURED, speedTps: 128, contextLength: 8192, peakConcurrency: 8 })).body)
    const balanceOf = () => db.contractBalances.find((b) => b.orgId === ORG)!
    const before = balanceOf().balanceCents

    const bought = await callAsync(db, 'POST', `/deployments/reserved?orgId=${ORG}`, {
      cookie,
      body: { handle: quoted.handle, duration: 'month', name: 'reserved-1' },
    })
    expect(bought.res.statusCode).toBe(200)
    const receipt = peelEnvelope<Purchase>(bought.res.json())
    // The balance moved by exactly the quoted tier price — preview ≡ bill, and
    // the money actually left.
    expect(balanceOf().balanceCents).toBe(before - receipt.paidCents)
    const debit = db.contractBalanceEntries.find((e) => e.idempotencyKey === `reserved-purchase:${receipt.deployment.id}`)
    expect(debit?.direction).toBe('debit')
    expect(debit?.amountCents).toBe(receipt.paidCents)
  })

  it('a replayed purchase does not debit twice — the handle is the idempotency key', async () => {
    const quoted = sellableQuote((await quote(db, cookie, { ...MEASURED, speedTps: 128, contextLength: 8192, peakConcurrency: 8 })).body)
    const balanceOf = () => db.contractBalances.find((b) => b.orgId === ORG)!
    const body = { handle: quoted.handle, duration: 'month', name: 'reserved-1' }
    const first = await callAsync(db, 'POST', `/deployments/reserved?orgId=${ORG}`, { cookie, body })
    expect(first.res.statusCode).toBe(200)
    const afterFirst = balanceOf().balanceCents

    const replay = await callAsync(db, 'POST', `/deployments/reserved?orgId=${ORG}`, { cookie, body })
    expect(replay.res.statusCode).toBe(200)
    // The replay returns the original deployment and does not bill again.
    expect(balanceOf().balanceCents).toBe(afterFirst)
    expect(db.contractBalanceEntries.filter((e) => e.meterKey === 'reserved_endpoint')).toHaveLength(1)
  })

  it('an unfunded org is refused with contract-settlement.BALANCE_INSUFFICIENT and leaves no endpoint behind', async () => {
    const quoted = sellableQuote((await quote(db, cookie, { ...MEASURED, speedTps: 128, contextLength: 8192, peakConcurrency: 8 })).body)
    const balance = db.contractBalances.find((b) => b.orgId === ORG)!
    balance.balanceCents = 100 // the tier costs more than this
    const deploymentsBefore = db.deployments.length
    const entriesBefore = db.contractBalanceEntries.length

    const bought = await callAsync(db, 'POST', `/deployments/reserved?orgId=${ORG}`, {
      cookie,
      body: { handle: quoted.handle, duration: 'month', name: 'reserved-1' },
    })
    expect(bought.res.statusCode).toBe(409)
    expect(errorCode(bought.res)).toBe('contract-settlement.BALANCE_INSUFFICIENT')
    // A refused purchase leaves NOTHING: no endpoint, no ledger row, no spent
    // handle — and the balance is untouched.
    expect(db.deployments.length).toBe(deploymentsBefore)
    expect(db.contractBalanceEntries.length).toBe(entriesBefore)
    expect(balance.balanceCents).toBe(100)
    expect(db.reservedQuotes.find((q) => q.handle === quoted.handle)?.consumedBy).toBeNull()
  })

  it('POST /deployments/:id/renew extends the window on a CAS base and debits it once', async () => {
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

  it('the published band table is RETIRED — the route is gone and the quote is the price', async () => {
    // ADR-0052 §billing face: the band is machine, so the published band table
    // folds away together with the read face that fed it. A tenant's price is
    // the quote for its own declaration. An unmounted route has no handler at
    // all — the mock router refuses the call.
    await expect(
      callAsync(db, 'GET', `/deployments/reserved/packages?orgId=${ORG}&gpuCount=1`, { cookie }),
    ).rejects.toThrow(/No mock route/)
    // The neighbours stay mounted — a retirement never takes a sibling with it.
    const options = await callAsync(
      db,
      'GET',
      `/deployments/reserved/options?orgId=${ORG}&modelId=${MEASURED.modelId}&versionId=${MEASURED.versionId}`,
      { cookie },
    )
    expect(options.res.statusCode).toBe(200)
  })

  it('GET /deployments/reserved/options answers the MENU — rungs only, no price and no machine fact', async () => {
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

  // The menu route validates its query BEFORE any org-scoped lookup: a call
  // missing modelId/versionId is a 400 core.INVALID_ARGUMENT — not a 404 and
  // never a crash. The console's wizard guards this with `enabled`, so only
  // direct API callers ever see it.
  it('GET /deployments/reserved/options refuses a call without modelId/versionId with 400 core.INVALID_ARGUMENT', async () => {
    const { res } = await callAsync(db, 'GET', `/deployments/reserved/options?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(400)
    expect(errorCode(res)).toBe('core.INVALID_ARGUMENT')
  })

  it('GET /deployments/reserved/options answers an EMPTY menu with the REFUSAL PACKET — 暂不可售 is a body, not an error', async () => {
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
    const { res } = await callAsync(
      db,
      'GET',
      `/deployments/reserved/options?orgId=${ORG}&modelId=mdl_other000000000000000000&versionId=ver_other0000000000000000`,
      { cookie },
    )
    expect(res.statusCode).toBe(404)
    expect(errorCode(res)).toBe('model-registry.MODEL_NOT_FOUND')
  })

  it('the reserved routes are wired, and the published band table is not among them', () => {
    const routes = allRoutes()
    expect(matchRoute(routes, 'GET', '/deployments/reserved/options')?.route.pattern).toBe('/deployments/reserved/options')
    expect(matchRoute(routes, 'POST', '/deployments/reserved/quote')?.route.pattern).toBe('/deployments/reserved/quote')
    expect(matchRoute(routes, 'POST', '/deployments/reserved')?.route.pattern).toBe('/deployments/reserved')
    expect(matchRoute(routes, 'GET', '/deployments/dep_x/reserved-price')?.route.pattern).toBe('/deployments/:deploymentId/reserved-price')
    expect(matchRoute(routes, 'POST', '/deployments/dep_x/renew')?.route.pattern).toBe('/deployments/:deploymentId/renew')
    // The BILLING price table is retired (ADR-0052 §billing face): the band is
    // machine, so the published band table and its read face fold away.
    expect(matchRoute(routes, 'GET', '/deployments/reserved/packages')).toBeNull()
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

// The reserved SPEECH arm (ADR-0084): the same two faces, a different
// declaration shape. The ARM is the version's detected family, never the
// caller's choice — and `contexts` on the menu is the wire discriminant the
// console reads (its absence IS the speech arm).
describe('reserved speech arm (ADR-0084)', () => {
  type SpeechDeclaration = {
    modelId: string
    versionId: string
    speedRtf: number
    peakConcurrency: number
  }
  type Tier = { duration: string; priceCents: number; availability: string }
  type SpeechSellable = {
    sellable: true
    handle: string
    expiresAt: string
    echo: SpeechDeclaration
    tiers: Tier[]
    warnings: string[]
  }
  type SpeechUnsellable = {
    sellable: false
    reasons: { code: string; detail: string }[]
    alternatives: { kind: string; params: Record<string, unknown> }[]
  }
  type Purchase = {
    deployment: {
      id: string
      state: string
      declaredSpec: { speedRtf: number; peakConcurrency: number } | null
      reservedDuration: string | null
      reservedUntil: string | null
    }
    paidCents: number
    reservedUntil: string
  }

  /** The measured seeded ASR version (SenseVoiceSmall) — the platform can
   *  promise for it. */
  const SENSEVOICE = { modelId: 'mdl_speechasr00000000000000', versionId: 'ver_speechasrv100000000000' }
  /** The seeded TTS version — detected as a speech family, nothing measured:
   *  the empty-menu face. */
  const COSYVOICE = { modelId: 'mdl_speechtts00000000000000', versionId: 'ver_speechttsv100000000000' }
  /** A token version, for the wrong-arm probe. */
  const TOKEN = { modelId: 'mdl_qwentest000000000000000', versionId: 'ver_qwenv10000000000000000' }

  async function speechQuote(db: Db, cookie: Record<string, string>, body: SpeechDeclaration) {
    const { res } = await callAsync(db, 'POST', `/deployments/reserved/quote?orgId=${ORG}`, { cookie, body })
    return { res, body: peelEnvelope<SpeechSellable | SpeechUnsellable>(res.json()) }
  }

  it('GET /deployments/reserved/options publishes the RTF matrix with NO contexts axis', async () => {
    const { res } = await callAsync(
      db,
      'GET',
      `/deployments/reserved/options?orgId=${ORG}&modelId=${SENSEVOICE.modelId}&versionId=${SENSEVOICE.versionId}`,
      { cookie },
    )
    expect(res.statusCode).toBe(200)
    const menu = peelEnvelope<{
      sellable: boolean
      speeds: { speedRtf: number; peakConcurrency: number[]; contexts?: unknown }[]
    }>(res.json())
    expect(menu.sellable).toBe(true)
    expect(menu.speeds.length).toBeGreaterThan(0)
    // Every rung is a speech rung — no contexts key anywhere. That shape is
    // the arm discriminant the console reads (ADR-0084).
    for (const speed of menu.speeds) {
      expect(typeof speed.speedRtf).toBe('number')
      expect(Array.isArray(speed.peakConcurrency)).toBe(true)
      expect(speed).not.toHaveProperty('contexts')
    }
    // A rung the menu publishes is a rung the quote can price — the menu
    // never offers a declaration the quote refuses.
    const speed = menu.speeds[0]!
    const quoted = await speechQuote(db, cookie, {
      ...SENSEVOICE,
      speedRtf: speed.speedRtf,
      peakConcurrency: speed.peakConcurrency[0]!,
    })
    expect(quoted.res.statusCode).toBe(200)
    expect(quoted.body.sellable).toBe(true)
    // No price and no machine fact on the menu face.
    const raw = JSON.stringify(menu)
    expect(raw).not.toMatch(/price|cents/i)
    expect(raw).not.toMatch(/gpu|vram|band|tensor|pipeline|contexts/i)
  })

  it('POST /deployments/reserved/quote sells a speech declaration at the RTF ladder rungs', async () => {
    // A declared 1.5× is sold as the 2× rung; 3 streams as the 4 rung.
    const { res, body } = await speechQuote(db, cookie, { ...SENSEVOICE, speedRtf: 1.5, peakConcurrency: 3 })
    expect(res.statusCode).toBe(200)
    if (!body.sellable) throw new Error(`expected sellable, got ${body.reasons.map((r) => r.code).join(', ')}`)
    expect(body.echo).toEqual({ ...SENSEVOICE, speedRtf: 2, peakConcurrency: 4 })
    expect(body.tiers.map((t) => t.duration)).toEqual(['day', 'week', 'month', 'quarter'])
    expect(body.tiers.every((t) => t.priceCents > 0 && t.availability === 'available')).toBe(true)
    expect(body.warnings).toEqual([])
  })

  it('POST /deployments/reserved buys the speech promise — the row carries {speedRtf, peakConcurrency} and debits once', async () => {
    const quoted = await speechQuote(db, cookie, { ...SENSEVOICE, speedRtf: 2, peakConcurrency: 4 })
    if (!quoted.body.sellable) throw new Error('expected a sellable speech quote')
    const quoteBody = quoted.body

    const bought = await callAsync(db, 'POST', `/deployments/reserved?orgId=${ORG}`, {
      cookie,
      body: { handle: quoteBody.handle, duration: 'month', name: 'asr-reserved-1' },
    })
    expect(bought.res.statusCode).toBe(200)
    const receipt = peelEnvelope<Purchase>(bought.res.json())
    expect(receipt.paidCents).toBe(quoteBody.tiers.find((t) => t.duration === 'month')!.priceCents)
    expect(receipt.deployment.state).toBe('provisioning')
    // The promise frozen on the row is the speech shape — no context field,
    // no machine fact.
    expect(receipt.deployment.declaredSpec).toEqual({ speedRtf: 2, peakConcurrency: 4 })
    expect(receipt.deployment.declaredSpec).not.toHaveProperty('contextLength')
    expect(receipt.deployment.reservedDuration).toBe('month')
    expect(db.contractBalanceEntries.filter((e) => e.meterKey === 'reserved_endpoint')).toHaveLength(1)

    // The deployment row published by the read face keeps the same promise.
    const fetched = await callAsync(db, 'GET', `/deployments/${receipt.deployment.id}?orgId=${ORG}`, { cookie })
    const row = dig<{ declaredSpec: unknown }>(fetched.res.json(), 'deployment')
    expect(row.declaredSpec).toEqual({ speedRtf: 2, peakConcurrency: 4 })
  })

  it('the wrong arm is a 400 core.INVALID_ARGUMENT, never a sellability verdict', async () => {
    // A token body against a speech version.
    const tokenBody = await callAsync(db, 'POST', `/deployments/reserved/quote?orgId=${ORG}`, {
      cookie,
      body: { ...SENSEVOICE, speedTps: 128, contextLength: 8192, peakConcurrency: 1 },
    })
    expect(tokenBody.res.statusCode).toBe(400)
    expect(errorCode(tokenBody.res)).toBe('core.INVALID_ARGUMENT')

    // A speech body against a token version.
    const speechBody = await callAsync(db, 'POST', `/deployments/reserved/quote?orgId=${ORG}`, {
      cookie,
      body: { ...TOKEN, speedRtf: 1, peakConcurrency: 1 },
    })
    expect(speechBody.res.statusCode).toBe(400)
    expect(errorCode(speechBody.res)).toBe('core.INVALID_ARGUMENT')

    // A mixed body — the arm's own fields plus the other arm's — is a caller
    // bug too, not a declaration to price.
    const mixed = await callAsync(db, 'POST', `/deployments/reserved/quote?orgId=${ORG}`, {
      cookie,
      body: { ...SENSEVOICE, speedRtf: 1, contextLength: 8192, peakConcurrency: 1 },
    })
    expect(mixed.res.statusCode).toBe(400)
    expect(errorCode(mixed.res)).toBe('core.INVALID_ARGUMENT')
  })

  it('the unmeasured TTS version answers an EMPTY speech-shaped menu packet', async () => {
    const { res } = await callAsync(
      db,
      'GET',
      `/deployments/reserved/options?orgId=${ORG}&modelId=${COSYVOICE.modelId}&versionId=${COSYVOICE.versionId}`,
      { cookie },
    )
    expect(res.statusCode).toBe(200)
    const menu = peelEnvelope<{
      sellable: boolean
      speeds: unknown[]
      reasons: { code: string; detail: string }[]
      alternatives: { kind: string; params: Record<string, unknown> }[]
    }>(res.json())
    expect(menu.sellable).toBe(false)
    expect(menu.speeds).toEqual([])
    expect(menu.reasons.map((r) => r.code)).toContain('no_measurement')
    // No sibling speech version exists, so no counterfactual is offered —
    // and none may cross into the token arm's declaration shape.
    expect(menu.alternatives).toEqual([])
    const raw = JSON.stringify(menu)
    expect(raw).not.toMatch(/price|cents/i)
    expect(raw).not.toMatch(/gpu|vram|band|tensor|pipeline/i)
  })
})
