// Contract tests: every mock response must peel, via the frontend's own canonical
// peeler (the exact function apiFetch runs), to the shape the console pages consume.

import { describe, expect, it } from 'vitest'
import { peelEnvelope, peelToCanonical } from '../src/lib/transport'
import { peelGpuCatalog } from '../src/lib/resources/gpu'
import { getBillingRollup } from '../src/lib/resources/billing'
import { buildDailySeries } from '../src/lib/billing'
import { callAsync, makeDb, demoCookie, DEMO, ORG } from './testkit'

describe('system & auth', () => {
  it('GET /ready is a bare {status:"ok"} object', async () => {
    const { res } = await callAsync(makeDb().db, 'GET', '/ready')
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ status: 'ok' })
  })

  it('POST /auth/login wraps {user} in the success envelope and sets the session cookie', async () => {
    const { res } = await callAsync(makeDb().db, 'POST', '/auth/login', {
      body: { email: DEMO.email, password: DEMO.password },
    })
    expect(res.statusCode).toBe(200)
    const raw = res.json() as { success: boolean; data: { user: { email: string } } }
    expect(raw.success).toBe(true)
    expect(peelEnvelope<{ user: { email: string } }>(raw).user.email).toBe(DEMO.email)
    expect(res.header('set-cookie')).toContain('HttpOnly')
  })

  it('bad credentials → 401 auth.INVALID_CREDENTIALS in the error envelope', async () => {
    const { res } = await callAsync(makeDb().db, 'POST', '/auth/login', { body: { email: DEMO.email, password: 'nope-nope' } })
    expect(res.statusCode).toBe(401)
    const raw = res.json() as { success: boolean; error: { code: string } }
    expect(raw.success).toBe(false)
    expect(raw.error.code).toBe('auth.INVALID_CREDENTIALS')
  })

  it('register → 201 + session cookie + personal org', async () => {
    const db = makeDb().db
    const { res } = await callAsync(db, 'POST', '/auth/register', {
      body: { email: 'new@example.com', password: 'Password1!', name: 'New User' },
    })
    expect(res.statusCode).toBe(201)
    expect(res.header('set-cookie')).toContain('session=')
    const cookie = { session: /session=([^;]+)/.exec(res.header('set-cookie') ?? '')?.[1] ?? '' }
    const { res: orgsRes } = await callAsync(db, 'GET', '/orgs', { cookie })
    const orgs = peelToCanonical<{ name: string }[]>(orgsRes.json())
    expect(orgs.length).toBeGreaterThan(0)
  })

  it('GET /auth/me without session → 401 (frontend falls back, then redirects to login)', async () => {
    const { res } = await callAsync(makeDb().db, 'GET', '/auth/me')
    expect(res.statusCode).toBe(401)
  })
})

describe('orgs & api keys', () => {
  it('GET /orgs peels to Org[] with role', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', '/orgs', { cookie })
    const orgs = peelToCanonical<{ id: string; name: string; role?: string }[]>(res.json())
    expect(orgs.map((o) => o.name)).toContain('acme')
  })

  it('api key list rows carry prefix (frontend type) and keyPrefix (backend type)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/api-keys?orgId=${ORG}`, { cookie })
    const keys = peelToCanonical<{ prefix?: string; keyPrefix?: string; name: string }[]>(res.json())
    expect(keys.length).toBeGreaterThan(0)
    expect(keys[0]!.keyPrefix).toBeTruthy()
    expect(keys[0]!.prefix).toBeTruthy()
  })

  it('POST /api-keys returns plaintext sk-… once (ApiKeys.tsx stores data.key)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/api-keys?orgId=${ORG}`, { cookie, body: { name: 'ci-key' } })
    expect(res.statusCode).toBe(201)
    // apiFetch peels {success,data:{…flat…}} → the flat object ('key' is a string,
    // so the guarded 'key' singleton skips it).
    const data = peelToCanonical<{ key: string; id: string; name: string }>(res.json())
    expect(data.key.startsWith('sk-')).toBe(true)
    expect(data.name).toBe('ci-key')
  })

  it('org-scoped calls without ?orgId= → 400 core.INVALID_ARGUMENT', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', '/models', { cookie })
    expect(res.statusCode).toBe(400)
    expect((res.json() as { error: { code: string } }).error.code).toBe('core.INVALID_ARGUMENT')
  })
})

describe('model registry & gpu', () => {
  it('GET /models peels to Model[]', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/models?orgId=${ORG}`, { cookie })
    const models = peelToCanonical<{ id: string; orgId: string; name: string; lifecycleState: string }[]>(res.json())
    expect(models.length).toBeGreaterThan(0)
    expect(models[0]!.orgId).toBe(ORG)
    expect(['active', 'deprecated', 'deleted']).toContain(models[0]!.lifecycleState)
  })

  it('GET /gpu/catalog unwraps {catalog} and canonicalizes to entries with vramMb + per-second price', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/gpu/catalog?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    // peelToCanonical's 'catalog' exception returns the inner catalog object…
    const inner = peelToCanonical<{ specs: unknown[]; offerings: Record<string, unknown>; lastRefreshedAt: string }>(res.json())
    expect(Array.isArray(inner.specs)).toBe(true)
    expect(inner.lastRefreshedAt).toBeTruthy()
    // …and resources/gpu canonicalizes specs+offerings to the page-facing entries.
    const entries = peelGpuCatalog(inner)
    expect(entries.length).toBeGreaterThanOrEqual(4)
    expect(entries[0]!.vramMb).toBeGreaterThan(0)
    expect(entries[0]!.pricePerSecondCny).toBeGreaterThan(0)
  })

  it('POST /sizing/plan answers {plan} and peels to the plan object (wizard reads planObj.gpuType)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/sizing/plan?orgId=${ORG}`, {
      cookie,
      body: { versionId: 'ver_qwenv10000000000000000', orgId: ORG },
    })
    expect(res.statusCode).toBe(200)
    // Backend wraps {plan}; the peeler's 'plan' exception returns the plan object.
    expect((res.json() as { success: boolean; data: { plan: unknown } }).data.plan).toBeTruthy()
    const plan = peelToCanonical<{ gpuType: string; gpuCount: number; vramBreakdown: Record<string, number> }>(res.json())
    expect(plan.gpuType).toBeTruthy()
    expect(plan.gpuCount).toBeGreaterThanOrEqual(1)
    expect(plan.vramBreakdown.totalRequiredMb).toBeGreaterThan(0)
  })

  it('POST /sizing/validate-override peels {result} to the result object', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/sizing/validate-override?orgId=${ORG}`, {
      cookie,
      body: { gpuType: 'A100-80G', gpuCount: 8, detection: { minVramMb: 16384 } },
    })
    expect(res.statusCode).toBe(200)
    const result = peelToCanonical<{ valid: boolean; plan?: { gpuType: string; gpuCount: number } }>(res.json())
    expect(result.valid).toBe(true)
    expect(result.plan?.gpuType).toBe('A100-80G')
  })

  it('GET /quantization/options/:v peels {options} to the bare QuantizationOption[] the panel consumes', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/quantization/options/ver_qwenv10000000000000000?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const options = peelToCanonical<{ method: string; bits: number; estimatedVramMb: number }[]>(res.json())
    expect(Array.isArray(options)).toBe(true)
    expect(options.length).toBe(5)
    expect(options.every((o) => o.estimatedVramMb > 0)).toBe(true)
  })
})

describe('upload flow', () => {
  it('init-upload → same-origin uploadUrl → complete dedups by sha256', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const sha = 'a'.repeat(64)
    const init = await callAsync(db, 'POST', `/artifacts/blobs/init-upload?orgId=${ORG}`, {
      cookie,
      body: { sha256: sha, sizeBytes: 1234, contentType: 'application/octet-stream' },
    })
    expect(init.res.statusCode).toBe(200)
    const initBody = peelToCanonical<{ uploadUrl: string; blobKey: string }>(init.res.json())
    expect(initBody.uploadUrl).toBe(`/__mock/blob/${sha}`)
    expect(initBody.blobKey).toBe(`blobs/${sha}`)

    // complete before PUT → 404 BLOB_NOT_FOUND
    const early = await callAsync(db, 'POST', `/artifacts/blobs/complete?orgId=${ORG}`, { cookie, body: { sha256: sha } })
    expect(early.res.statusCode).toBe(404)

    // PUT registers the blob (middleware blob sink)
    db.blobs.set(sha, { sha256: sha, orgId: ORG, sizeBytes: 1234, refcount: 1, createdAt: new Date().toISOString() })
    const done = await callAsync(db, 'POST', `/artifacts/blobs/complete?orgId=${ORG}`, { cookie, body: { sha256: sha, size: 1234, originalPath: 'model.safetensors' } })
    expect(done.res.statusCode).toBe(200)
    // {blob: {sha256,…}} passes through unpeeled ('blob' value has no id).
    const blob = peelToCanonical<{ blob: { sha256: string; size: number } }>(done.res.json())
    expect(blob.blob.sha256).toBe(sha)
  })

  it('created versions are born available with detectionResult (synchronous detection)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const created = await callAsync(db, 'POST', `/models/mdl_qwentest000000000000000/versions?orgId=${ORG}`, {
      cookie,
      body: { orgId: ORG, manifestUri: 'models/x/9/manifest.json', tag: 'v9' },
    })
    expect(created.res.statusCode).toBe(200)
    // apiFetch peels {success,data:{version}} → the version object (peelToCanonical)
    const version = peelToCanonical<{ id: string; lifecycleState: string; detectionResult: { family: string } | null }>(created.res.json())
    expect(version?.lifecycleState).toBe('available')
    expect(version?.detectionResult?.family).toBe('qwen')
  })
})

describe('billing & observability', () => {
  it('billing usage totals survive peeling and feed getBillingRollup', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/billing/inference/usage?orgId=${ORG}&startDate=2020-01-01T00:00:00Z&endDate=2030-01-01T00:00:00Z`, { cookie })
    expect(res.statusCode).toBe(200)
    const data = peelToCanonical<Record<string, unknown>>(res.json())
    const rollup = getBillingRollup(data)
    expect(rollup).not.toBeNull()
    expect((rollup?.cost ?? 0)).toBeGreaterThan(0)
    expect((rollup?.records ?? 0)).toBeGreaterThan(0)
  })

  it('observability usage returns hourly records the console can chart', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/observability/usage?orgId=${ORG}`, { cookie })
    const records = peelToCanonical<{ periodStart: string; costCny: number; qty: number }[]>(res.json())
    expect(records.length).toBeGreaterThan(10)
    const days = buildDailySeries(records, null, null)
    expect(days.length).toBeGreaterThan(0)
    expect(days[0]!.cost).toBeGreaterThan(0)
  })

  it('observability deployment metrics ride inside the deployment object', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/observability/deployments/dep_qwentest0000000000000?orgId=${ORG}`, { cookie })
    // apiFetch peels {success,data:{deployment}} → the deployment object
    const dep = peelToCanonical<{ deploymentId: string; state: string; health: string; metrics: { requests: number } }>(res.json())
    expect(dep?.deploymentId).toBe('dep_qwentest0000000000000')
    expect(dep?.health).toBe('healthy')
    expect(dep?.metrics.requests).toBeGreaterThan(0)
  })
})

describe('org isolation', () => {
  it('cross-org reads are invisible (404, same as missing)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    // create a second user+org
    const reg = await callAsync(db, 'POST', '/auth/register', { body: { email: 'other@example.com', password: 'Password1!', name: 'Other' } })
    const otherCookie = { session: /session=([^;]+)/.exec(reg.res.header('set-cookie') ?? '')?.[1] ?? '' }
    const { res: orgsRes } = await callAsync(db, 'GET', '/orgs', { cookie: otherCookie })
    const otherOrg = peelToCanonical<{ id: string }[]>(orgsRes.json())[0]!.id

    const { res } = await callAsync(db, 'GET', `/models/mdl_qwentest000000000000000?orgId=${otherOrg}`, { cookie })
    expect(res.statusCode).toBe(404)
    expect((res.json() as { error: { code: string } }).error.code).toBe('model-registry.MODEL_NOT_FOUND')
  })
})
