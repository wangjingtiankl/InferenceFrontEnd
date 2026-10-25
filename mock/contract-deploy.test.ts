// Contract tests (deployment slice — split from contract.test.ts, #37): every
// mock response must survive the frontend's own standard envelope peel, then
// yield the documented key the matching resource fetcher digs.

import { beforeEach, describe, expect, it } from 'vitest'
import { peelEnvelope } from '../src/lib/transport'
import { callAsync, makeDb, demoCookie, sessionCookie, ORG, dig, errorCode } from './testkit'
import type { Db } from './rows'

let db: Db
let cookie: Record<string, string>

beforeEach(async () => {
  db = makeDb().db
  cookie = await demoCookie(db)
})

describe('serverless (ADR-0041)', () => {
  it('POST /sizing/serverless-estimate answers {estimate} with the four-field view', async () => {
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
    // ADR-0051: a base weight enters as a hub link, and the IMPORT route is
    // what creates a model together with its detected version (the version
    // route only accepts a fine_tune adapter on an existing base).
    const importRes = await callAsync(db, 'POST', `/hub-import/models?orgId=${ORG}`, {
      cookie,
      body: { source: 'Qwen/Qwen3.8-0.6B-Instruct', name: 'qwen-soldout-demo' },
    })
    const imported = peelEnvelope<{ model: { id: string }; version: { id: string } }>(importRes.res.json())
    const soldout = await callAsync(db, 'POST', `/deployments/serverless?orgId=${ORG}`, {
      cookie,
      body: { modelId: imported.model.id, versionId: imported.version.id },
    })
    expect(soldout.res.statusCode).toBe(200)
    const queued = peelEnvelope<{ deploymentId: string; status: string }>(soldout.res.json())
    expect(queued.deploymentId).toBe('pending')
    expect(queued.status).toBe('queuing')
  }, 10_000)

  it('a metered create is operator-only: a plain member gets 403 deployment-lifecycle.OPERATOR_ONLY', async () => {
    // ADR-0041: the metered creates (POST /deployments and the serverless one)
    // sit behind `requireMeteredOperator`. The mock used to let any tenant
    // session create one — so a client could ship a metered-deploy path that
    // prod refuses with 403.
    const member = sessionCookie(db, 'usr_member000000000000000')
    const create = await callAsync(db, 'POST', `/deployments?orgId=${ORG}`, {
      cookie: member,
      body: { modelId: 'mdl_qwentest000000000000000', versionId: 'ver_qwenv10000000000000000', name: 'member-create', gpuType: 'A100-80G', gpuCount: 1 },
    })
    expect(create.res.statusCode).toBe(403)
    expect((create.res.json() as { error: { code: string } }).error.code).toBe('deployment-lifecycle.OPERATOR_ONLY')

    const serverless = await callAsync(db, 'POST', `/deployments/serverless?orgId=${ORG}`, {
      cookie: member,
      body: { modelId: 'mdl_qwentest000000000000000', versionId: 'ver_qwenv10000000000000000' },
    })
    expect(serverless.res.statusCode).toBe(403)
    expect((serverless.res.json() as { error: { code: string } }).error.code).toBe('deployment-lifecycle.OPERATOR_ONLY')
  })

  it('GET /deployments/metered-eligibility answers {meteredCreateAllowed:true} — the demo session IS on the platform-wide operator roster (ADR-0041)', async () => {
    const { res } = await callAsync(db, 'GET', `/deployments/metered-eligibility?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    // Bare boolean wrapper — no keyed dig; fetchMeteredEligibility reads the field directly.
    const elig = peelEnvelope<{ meteredCreateAllowed: boolean }>(res.json())
    expect(elig.meteredCreateAllowed).toBe(true)
  })

  it('GET /deployments/metered-eligibility answers false for a signed-in NON-operator — the same roster that gates /admin/*', async () => {
    const member = sessionCookie(db, 'usr_member000000000000000')
    const { res } = await callAsync(db, 'GET', `/deployments/metered-eligibility?orgId=${ORG}`, { cookie: member })
    expect(res.statusCode).toBe(200)
    const elig = peelEnvelope<{ meteredCreateAllowed: boolean }>(res.json())
    expect(elig.meteredCreateAllowed).toBe(false)
  })

  it('GET /deployments/metered-eligibility without a session → 401 auth.UNAUTHENTICATED', async () => {
    const { res } = await callAsync(db, 'GET', `/deployments/metered-eligibility?orgId=${ORG}`)
    expect(res.statusCode).toBe(401)
    expect(errorCode(res)).toBe('auth.UNAUTHENTICATED')
  })
})

describe('deployment timeline', () => {
  it('GET /deployments/:id/timeline peels to {state, events[]} with deployments.deployment.* kinds', async () => {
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
    const { res } = await callAsync(db, 'GET', `/deployments/dep_faileddemo00000000000/timeline?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const tl = peelEnvelope<{ state: string; failure?: { code?: string; cause?: string; logTail?: string }; events: { kind: string; cause?: string }[] }>(res.json())
    expect(tl.state).toBe('failed')
    expect(tl.failure?.code).toBe('deployment-lifecycle.RUNTIME_LOAD_FAILED')
    expect(tl.events.some((e) => e.kind === 'deployments.deployment.failed' && !!e.cause)).toBe(true)
  })

  it('unknown deployment → 404 deployment-lifecycle.DEPLOYMENT_NOT_FOUND', async () => {
    const { res } = await callAsync(db, 'GET', `/deployments/dep_nosuch00000000000000/timeline?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(404)
    expect(errorCode(res)).toBe('deployment-lifecycle.DEPLOYMENT_NOT_FOUND')
  })
})
