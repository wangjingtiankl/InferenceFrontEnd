// Contract tests: every mock response must survive the frontend's own standard
// envelope peel (the exact function apiFetch runs), then yield the documented
// key the matching resource fetcher digs — the shape console pages consume.

import { describe, expect, it } from 'vitest'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { peelEnvelope } from '../src/lib/transport'
import { peelGpuCatalog } from '../src/lib/resources/gpu'
import { callAsync, makeDb, demoCookie, DEMO, ORG, FakeRes } from './testkit'
import { allRoutes, createMockMiddleware } from './server'
import { matchRoute } from './router'
import type { Db } from './db'

// What each resource fetcher does under the new contract: peelEnvelope strips
// {success,data}; the fetcher then digs its endpoint's documented key. Siblings
// can never flip or drop fields the way the old key-name peeler did.
const dig = <T>(body: unknown, key: string): T =>
  (peelEnvelope<Record<string, unknown>>(body))[key] as T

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
    const orgs = dig<{ name: string }[]>(orgsRes.json(), 'orgs')
    expect(orgs.length).toBeGreaterThan(0)
  })

  it('GET /auth/me without session → 401 (frontend then redirects to login)', async () => {
    const { res } = await callAsync(makeDb().db, 'GET', '/auth/me')
    expect(res.statusCode).toBe(401)
  })
})

describe('orgs & api keys', () => {
  it('GET /orgs wraps {orgs} — fetcher digs Org[] with role', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', '/orgs', { cookie })
    const orgs = dig<{ id: string; name: string; role?: string }[]>(res.json(), 'orgs')
    expect(orgs.map((o) => o.name)).toContain('acme')
  })

  it('api key list rows carry only keyPrefix (backend wire — the console type reads keyPrefix)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/api-keys?orgId=${ORG}`, { cookie })
    const keys = dig<{ prefix?: string; keyPrefix?: string; lastUsedAt?: string | null; revokedAt?: string | null; name: string }[]>(res.json(), 'keys')
    expect(keys.length).toBeGreaterThan(0)
    expect(keys[0]!.keyPrefix).toBeTruthy()
    // No `prefix` alias — the mock must not paper over a shape the console
    // got wrong against the real backend.
    expect(keys[0]).not.toHaveProperty('prefix')
    expect(keys[0]).toHaveProperty('lastUsedAt')
    expect(keys[0]).toHaveProperty('revokedAt')
  })

  it('POST /api-keys answers exactly {key,keyId,keyPrefix} — plaintext sk-… once (ApiKeys.tsx stores data.key)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/api-keys?orgId=${ORG}`, { cookie, body: { name: 'ci-key' } })
    expect(res.statusCode).toBe(201)
    // apiFetch peels {success,data} → the flat object passes through.
    const data = peelEnvelope<{ key: string; keyId: string; keyPrefix: string }>(res.json())
    expect(data.key.startsWith('sk-')).toBe(true)
    expect(data.keyId).toBeTruthy()
    expect(data.keyPrefix).toBeTruthy()
    expect(Object.keys(data).sort()).toEqual(['key', 'keyId', 'keyPrefix'])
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
  it('GET /models wraps {models,total} — total is the org count, not the page size', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/models?orgId=${ORG}`, { cookie })
    const page = peelEnvelope<{ models: { id: string; orgId: string; name: string; lifecycleState: string }[]; total: number }>(res.json())
    expect(page.models.length).toBeGreaterThan(0)
    expect(page.total).toBe(page.models.length)
    expect(page.models[0]!.orgId).toBe(ORG)
    expect(['active', 'deprecated', 'deleted']).toContain(page.models[0]!.lifecycleState)

    // limit caps the page; total still reports the full org-scoped count.
    const capped = await callAsync(db, 'GET', `/models?orgId=${ORG}&limit=1`, { cookie })
    const cappedPage = peelEnvelope<{ models: unknown[]; total: number }>(capped.res.json())
    expect(cappedPage.models.length).toBe(1)
    expect(cappedPage.total).toBe(page.total)
  })

  it('datasets/jobs/runs/deployments carry the same {…,total} — total honors filters, not limit', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)

    const datasets = await callAsync(db, 'GET', `/datasets?orgId=${ORG}&limit=1`, { cookie })
    const dPage = peelEnvelope<{ datasets: unknown[]; total: number }>(datasets.res.json())
    expect(dPage.datasets.length).toBe(1)
    expect(dPage.total).toBe(2)

    const jobs = await callAsync(db, 'GET', `/training/jobs?orgId=${ORG}&limit=1`, { cookie })
    const jPage = peelEnvelope<{ jobs: { state: string }[]; total: number }>(jobs.res.json())
    expect(jPage.jobs.length).toBe(1)
    expect(jPage.total).toBe(4)

    // total honors the same ?state= filter — not the unfiltered org count.
    const failed = await callAsync(db, 'GET', `/training/jobs?orgId=${ORG}&state=failed`, { cookie })
    const fPage = peelEnvelope<{ jobs: { state: string }[]; total: number }>(failed.res.json())
    expect(fPage.jobs.length).toBe(1)
    expect(fPage.jobs[0]!.state).toBe('failed')
    expect(fPage.total).toBe(1)

    const runs = await callAsync(db, 'GET', `/eval/runs?orgId=${ORG}&limit=1`, { cookie })
    const rPage = peelEnvelope<{ runs: unknown[]; total: number }>(runs.res.json())
    expect(rPage.runs.length).toBe(1)
    expect(rPage.total).toBe(3)

    const deps = await callAsync(db, 'GET', `/deployments?orgId=${ORG}&limit=1`, { cookie })
    const depPage = peelEnvelope<{ deployments: unknown[]; total: number }>(deps.res.json())
    expect(depPage.deployments.length).toBe(1)
    expect(depPage.total).toBe(4)
  })

  it('GET /gpu/catalog unwraps {catalog} and canonicalizes to entries with vramMb (tenant wire has no price fields)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/gpu/catalog?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    // Envelope peel leaves {catalog}; resources/gpu digs 'catalog' explicitly…
    const inner = dig<{ specs: unknown[]; offerings: Record<string, unknown>; lastRefreshedAt: string }>(res.json(), 'catalog')
    expect(Array.isArray(inner.specs)).toBe(true)
    expect(inner.lastRefreshedAt).toBeTruthy()
    // …and resources/gpu canonicalizes specs+offerings to the page-facing entries.
    // Tenant-wire offerings carry {spec, preemptible} only — no price fields.
    const entries = peelGpuCatalog(inner)
    expect(entries.length).toBeGreaterThanOrEqual(4)
    expect(entries[0]!.vramMb).toBeGreaterThan(0)
    expect(entries[0]!.id).toBeTruthy()
  })

  it('POST /sizing/plan answers {plan}; the fetcher digs the plan object (wizard reads planObj.gpuType)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/sizing/plan?orgId=${ORG}`, {
      cookie,
      body: { detection: { family: 'qwen', minVramMb: 16384 }, gpuCatalog: { specs: [], offerings: {} }, orgId: ORG },
    })
    expect(res.statusCode).toBe(200)
    // Backend wraps {plan}; the sizing fetcher digs 'plan'.
    expect((res.json() as { success: boolean; data: { plan: unknown } }).data.plan).toBeTruthy()
    const plan = dig<{ gpuType: string; gpuCount: number; vramBreakdown: Record<string, number> }>(res.json(), 'plan')
    expect(plan.gpuType).toBeTruthy()
    expect(plan.gpuCount).toBeGreaterThanOrEqual(1)
    expect(plan.vramBreakdown.totalRequiredMb).toBeGreaterThan(0)
  })

  it('POST /sizing/validate-override wraps {result}; the fetcher digs it out', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/sizing/validate-override?orgId=${ORG}`, {
      cookie,
      body: { detection: { minVramMb: 16384 }, gpuCatalog: { specs: [], offerings: {} }, overrides: { gpuType: 'A100-80G', gpuCount: 8 } },
    })
    expect(res.statusCode).toBe(200)
    const result = dig<{ valid: boolean; plan?: { gpuType: string; gpuCount: number } }>(res.json(), 'result')
    expect(result.valid).toBe(true)
    expect(result.plan?.gpuType).toBe('A100-80G')
  })

  it('POST /sizing/quote answers the ADR-0036 card-hour shape — no plan/pricingBasis/platform fee, cold start reported not billed', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/sizing/quote?orgId=${ORG}`, {
      cookie,
      body: {
        detection: { minVramMb: 16384 },
        volume: { requestsPerMonth: 10_000, avgTokensPerRequest: 800, peakConcurrency: 4 },
        orgId: ORG,
      },
    })
    expect(res.statusCode).toBe(200)
    // resources/sizing digs the {quote} wrapper and reads these fields verbatim;
    // the retired plan/pricingBasis/platformFeeCnyPerMonth are gone from the wire.
    const quote = dig<Record<string, unknown> & {
      gpuUsageCnyPerMonth: number
      monthlyTotalCny: number
      billedGpuHoursPerMonth: number
      deployment: { gpuType: string; gpuCount: number }
      breakdown: { billedGpuSecondsPerMonth: number; coldStartGpuSecondsPerMonth: number }
    }>(res.json(), 'quote')
    expect(quote.monthlyTotalCny).toBe(quote.gpuUsageCnyPerMonth)
    expect(quote.billedGpuHoursPerMonth).toBeGreaterThan(0)
    expect(quote.deployment.gpuType).toBeTruthy()
    expect(quote.breakdown.billedGpuSecondsPerMonth).toBeGreaterThan(0)
    expect(quote.breakdown.coldStartGpuSecondsPerMonth).toBeGreaterThan(0)
    expect(Object.keys(quote)).not.toContain('plan')
    expect(Object.keys(quote)).not.toContain('pricingBasis')
    expect(Object.keys(quote)).not.toContain('platformFeeCnyPerMonth')
    expect(Object.keys(quote.breakdown)).not.toContain('servingGpuSecondsPerMonth')
    expect(Object.keys(quote.breakdown)).not.toContain('cycleOverheadGpuSecondsPerMonth')
  })

})

describe('upload flow', () => {
  it('init-upload → same-origin uploadUrl → complete dedups by sha256', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const sha = 'a'.repeat(64)
    const init = await callAsync(db, 'POST', `/artifacts/blobs/init-upload?orgId=${ORG}`, {
      cookie,
      body: { blobKey: sha },
    })
    expect(init.res.statusCode).toBe(200)
    const initBody = peelEnvelope<{ uploadUrl: string; blobKey: string }>(init.res.json())
    expect(initBody.uploadUrl).toBe(`/__mock/blob/${sha}`)
    expect(initBody.blobKey).toBe(`blobs/${sha}`)

    // complete before PUT → 404 BLOB_NOT_FOUND
    const early = await callAsync(db, 'POST', `/artifacts/blobs/complete?orgId=${ORG}`, { cookie, body: { sha256: sha } })
    expect(early.res.statusCode).toBe(404)

    // PUT registers the blob (middleware blob sink)
    db.blobs.set(sha, { sha256: sha, orgId: ORG, sizeBytes: 1234, refcount: 1, createdAt: new Date().toISOString() })
    const done = await callAsync(db, 'POST', `/artifacts/blobs/complete?orgId=${ORG}`, { cookie, body: { sha256: sha, size: 1234, originalPath: 'model.safetensors' } })
    expect(done.res.statusCode).toBe(200)
    // {blob: {sha256,…}} survives the envelope peel intact; artifacts digs .blob.
    const blob = peelEnvelope<{ blob: { sha256: string; size: number } }>(done.res.json())
    expect(blob.blob.sha256).toBe(sha)
  })

  it('multipart init → sign-parts → list-parts → complete → abort lifecycle', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const sha = 'b'.repeat(64)

    const init = await callAsync(db, 'POST', `/artifacts/blobs/multipart/init?orgId=${ORG}`, {
      cookie,
      body: { blobKey: sha, sizeBytes: 250, partSize: 100 },
    })
    expect(init.res.statusCode).toBe(200)
    const initBody = peelEnvelope<{ uploadId: string; key: string; partSize: number }>(init.res.json())
    expect(initBody.uploadId).toMatch(/^mock-/)
    expect(initBody.key).toBe(`blobs/${sha}`)
    expect(initBody.partSize).toBe(100)
    const { uploadId, key } = initBody

    const sign = await callAsync(db, 'POST', `/artifacts/blobs/multipart/sign-parts?orgId=${ORG}`, {
      cookie,
      body: { uploadId, key, partNumbers: [1, 2, 3] },
    })
    expect(sign.res.statusCode).toBe(200)
    const urls = peelEnvelope<{ urls: { partNumber: number; url: string }[] }>(sign.res.json()).urls
    expect(urls).toHaveLength(3)
    expect(urls[0]!.url).toBe(`/__mock/blob-part/${uploadId}/1`)

    // Part PUTs land in the middleware sink (not reachable via callAsync) — seed
    // mpuParts the way the sink would.
    db.mpuParts.set(`${uploadId}:1`, { partNumber: 1, etag: '"e1"', size: 100 })
    db.mpuParts.set(`${uploadId}:2`, { partNumber: 2, etag: '"e2"', size: 100 })
    const list = await callAsync(db, 'POST', `/artifacts/blobs/multipart/list-parts?orgId=${ORG}`, {
      cookie,
      body: { uploadId, key },
    })
    const parts = peelEnvelope<{ parts: { partNumber: number; etag: string; size: number }[] }>(list.res.json()).parts
    expect(parts).toEqual([
      { partNumber: 1, etag: '"e1"', size: 100 },
      { partNumber: 2, etag: '"e2"', size: 100 },
    ])

    const done = await callAsync(db, 'POST', `/artifacts/blobs/multipart/complete?orgId=${ORG}`, {
      cookie,
      body: {
        uploadId,
        key,
        sha256: sha,
        size: 250,
        originalPath: 'weights.safetensors',
        parts: [
          { partNumber: 1, etag: '"e1"' },
          { partNumber: 2, etag: '"e2"' },
          { partNumber: 3, etag: '"e3"' },
        ],
      },
    })
    expect(done.res.statusCode).toBe(200)
    const blob = peelEnvelope<{ blob: { sha256: string; size: number } }>(done.res.json()).blob
    expect(blob.sha256).toBe(sha)
    expect(db.blobs.get(sha)?.sizeBytes).toBe(250)
    expect(db.mpuUploads.has(uploadId)).toBe(false)
    expect(db.mpuParts.size).toBe(0)

    // After complete the upload is gone — sign-parts 404s; abort stays idempotent.
    const stale = await callAsync(db, 'POST', `/artifacts/blobs/multipart/sign-parts?orgId=${ORG}`, {
      cookie,
      body: { uploadId, key, partNumbers: [1] },
    })
    expect(stale.res.statusCode).toBe(404)
    const aborted = await callAsync(db, 'POST', `/artifacts/blobs/multipart/abort?orgId=${ORG}`, {
      cookie,
      body: { uploadId, key },
    })
    expect(aborted.res.statusCode).toBe(200)
    expect(peelEnvelope<{ aborted: boolean }>(aborted.res.json()).aborted).toBe(true)
  })

  it('created versions are born available with detectionResult (synchronous detection)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const created = await callAsync(db, 'POST', `/models/mdl_qwentest000000000000000/versions?orgId=${ORG}`, {
      cookie,
      body: { orgId: ORG, manifestUri: 'models/x/9/manifest.json', tag: 'v9' },
    })
    expect(created.res.statusCode).toBe(200)
    // apiFetch peels {success,data:{version,…}} → resources/models digs .version.
    const version = dig<{ id: string; lifecycleState: string; detectionResult: { family: string } | null }>(created.res.json(), 'version')
    expect(version?.lifecycleState).toBe('available')
    expect(version?.detectionResult?.family).toBe('qwen')
  })

  it('console adapter body creates the version: fine_tune + parentVersionId, inherited detection (ADR-0045)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const sha = 'c'.repeat(64)
    // The console uploads first (PUT + complete registers the blob)…
    db.blobs.set(sha, { sha256: sha, orgId: ORG, sizeBytes: 4096, refcount: 1, createdAt: new Date().toISOString() })
    // …then sends exactly this body (ModelDetail.handleUploadAdapter): the
    // adapter version lands under the base model row, `available`, with the
    // parent's detectionResult copied verbatim (detection cannot run on an
    // adapter manifest) and parentVersionId persisted.
    const created = await callAsync(db, 'POST', `/models/mdl_llamademo0000000000000/versions?orgId=${ORG}`, {
      cookie,
      body: {
        blobs: [{ sha256: sha, size: 4096, originalPath: 'adapter.safetensors' }],
        lineageType: 'fine_tune',
        parentVersionId: 'ver_llamav100000000000000',
        tag: 'lora-r8',
      },
    })
    expect(created.res.statusCode).toBe(200)
    const version = dig<{ versionNumber: number; lifecycleState: string; lineageType: string; parentVersionId: string; detectionResult: { family: string; parameterCount: number } | null }>(created.res.json(), 'version')
    expect(version.lifecycleState).toBe('available')
    expect(version.lineageType).toBe('fine_tune')
    expect(version.parentVersionId).toBe('ver_llamav100000000000000')
    const parent = db.versions.find((v) => v.id === 'ver_llamav100000000000000')!
    expect(version.detectionResult).toEqual(parent.detectionResult)

    // fine_tune without a parent → 422; a parent that is not an available,
    // detected version of the same model → 422 (model-registry.INVALID_BASE_VERSION).
    const noParent = await callAsync(db, 'POST', `/models/mdl_llamademo0000000000000/versions?orgId=${ORG}`, {
      cookie,
      body: { blobs: [{ sha256: sha, size: 1, originalPath: 'a.safetensors' }], lineageType: 'fine_tune' },
    })
    expect(noParent.res.statusCode).toBe(422)
    expect((noParent.res.json() as { error: { code: string } }).error.code).toBe('model-registry.INVALID_BASE_VERSION')
    const badParent = await callAsync(db, 'POST', `/models/mdl_llamademo0000000000000/versions?orgId=${ORG}`, {
      cookie,
      body: { blobs: [{ sha256: sha, size: 1, originalPath: 'a.safetensors' }], lineageType: 'fine_tune', parentVersionId: 'ver_qwenv10000000000000000' },
    })
    expect(badParent.res.statusCode).toBe(422)

    // Neither leg → 400; an unknown blob means the upload leg never ran → 404,
    // mirroring the backend's assemble-from-storage semantics.
    const empty = await callAsync(db, 'POST', `/models/mdl_llamademo0000000000000/versions?orgId=${ORG}`, { cookie, body: { tag: 'x' } })
    expect(empty.res.statusCode).toBe(400)
    const missing = await callAsync(db, 'POST', `/models/mdl_llamademo0000000000000/versions?orgId=${ORG}`, {
      cookie,
      body: { blobs: [{ sha256: 'd'.repeat(64), size: 1, originalPath: 'w' }] },
    })
    expect(missing.res.statusCode).toBe(404)
    expect((missing.res.json() as { error: { code: string } }).error.code).toBe('artifact-storage.BLOB_NOT_FOUND')
  })
})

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
    expect((res.json() as { error: { code: string } }).error.code).toBe('deployment-lifecycle.DEPLOYMENT_NOT_FOUND')
  })
})

describe('billing & observability', () => {
  it('billing usage returns the aggregate MeteredUsage object (GPU-seconds)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/billing/inference/usage?orgId=${ORG}&startDate=2020-01-01T00:00:00Z&endDate=2030-01-01T00:00:00Z`, { cookie })
    expect(res.statusCode).toBe(200)
    // `usage` is an OBJECT — the envelope peel keeps the wrapper for the
    // billing fetcher to read verbatim.
    const data = peelEnvelope<{ usage: { value: number; periodStart: string; periodEnd: string; aggregation: string; source: string; rollupLag: number | null } }>(res.json())
    expect(data.usage.value).toBeGreaterThan(0)
    expect(data.usage.periodStart).toBeTruthy()
    expect(data.usage.periodEnd).toBeTruthy()
    expect(data.usage.source).toBe('rollup')
  })

  // The backend keeps the subscription routes retired-in-place (ADR-0036
  // decision 5) — routed, but no longer a pricing surface. The console no
  // longer consumes them; these stay as wire-shape coverage of the mock mirror.
  it('GET /billing/subscription keeps the {subscription:null} shape detectable after peeling (demo seed has no subscription)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/billing/subscription?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    // {subscription:null} survives the envelope peel intact — a valid state,
    // never a 404.
    const peeled = peelEnvelope<Record<string, unknown>>(res.json())
    expect('subscription' in peeled).toBe(true)
    expect(peeled.subscription).toBeNull()
  })

  it('POST /billing/checkout answers 201 and peels to the flat {sessionId,url,customerId} session', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/billing/checkout?orgId=${ORG}`, {
      cookie,
      body: {
        priceId: 'price_payg_monthly',
        provider: 'alipay',
        successUrl: 'http://localhost:5173/billing?checkout=success',
        cancelUrl: 'http://localhost:5173/billing?checkout=cancel',
      },
    })
    expect(res.statusCode).toBe(201)
    const raw = res.json() as { success: boolean; data: { sessionId: string; url: string; customerId: string } }
    expect(raw.success).toBe(true)
    // Relative url keeps the demo redirect same-origin instead of leaving the mock.
    expect(raw.data.url).toBe('/billing?checkout=success')
    const session = peelEnvelope<{ sessionId: string; url: string; customerId: string }>(res.json())
    expect(session.sessionId).toBe('mock_cs_1')
    expect(session.customerId).toBe('mock_cus_1')
  })

  it('POST /billing/checkout rejects a retired/unknown priceId with 400 billing.INVALID_PRICE', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/billing/checkout?orgId=${ORG}`, {
      cookie,
      body: {
        priceId: 'price_pro_monthly',
        provider: 'alipay',
        successUrl: 'http://localhost:5173/billing?checkout=success',
        cancelUrl: 'http://localhost:5173/billing?checkout=cancel',
      },
    })
    expect(res.statusCode).toBe(400)
    expect((res.json() as { error: { code: string } }).error.code).toBe('billing.INVALID_PRICE')
  })

  it('POST /billing/cancel peels to {canceled:true}; the backend takes no body', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/billing/cancel?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    expect(peelEnvelope<{ canceled: boolean }>(res.json()).canceled).toBe(true)
  })

  it('POST /billing/topup answers 201 {checkout} with a same-origin url; the mock settles instantly (balance credited, bounds enforced)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const before = dig<{ balance: { balanceCents: number } | null }>(
      (await callAsync(db, 'GET', `/balances?orgId=${ORG}`, { cookie })).res.json(),
      'balance',
    )
    const base = before?.balanceCents ?? 0
    const { res } = await callAsync(db, 'POST', `/billing/topup?orgId=${ORG}`, {
      cookie,
      body: { amountCents: 1000_00, successUrl: 'http://localhost:5173/billing?topup=success', cancelUrl: 'http://localhost:5173/billing?topup=cancel' },
    })
    expect(res.statusCode).toBe(201)
    // dig 'checkout' — resources/billing.createWalletTopup's apiFetch<{checkout}> generic.
    const checkout = dig<{ sessionId: string; url: string; customerId: string }>(res.json(), 'checkout')
    // Relative url keeps the demo redirect same-origin (safeCheckoutTarget).
    expect(checkout.url).toBe('/billing?topup=success')
    expect(checkout.sessionId).toBeTruthy()
    const after = dig<{ id: string; balanceCents: number } | null>(
      (await callAsync(db, 'GET', `/balances?orgId=${ORG}`, { cookie })).res.json(),
      'balance',
    )
    expect(after?.balanceCents).toBe(base + 1000_00)
    // The credited ledger row classifies itself as paid funding (dogfood #6).
    const topupEntries = dig<{ direction: string; kind?: string; idempotencyKey: string }[]>(
      (await callAsync(db, 'GET', `/balances/${after!.id}/entries?orgId=${ORG}`, { cookie })).res.json(),
      'entries',
    )
    expect(topupEntries.find((e) => e.idempotencyKey.startsWith('topup:'))?.kind).toBe('topup')
    // walletTopupCheckoutSchema bounds: amountCents outside ¥10..¥50,000 → 400.
    const bad = await callAsync(db, 'POST', `/billing/topup?orgId=${ORG}`, {
      cookie,
      body: { amountCents: 5, successUrl: 'http://localhost:5173/billing', cancelUrl: 'http://localhost:5173/billing' },
    })
    expect(bad.res.statusCode).toBe(400)
  })

  it('GET /training/limits carries only the single concurrency ceiling (no plan tier, no entitlement flags)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/training/limits?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    // Dashboard's usage meter reads limits.concurrency.{limit,running} verbatim.
    const limits = dig<{ concurrency: { limit: number; running: number } }>(res.json(), 'limits')
    expect(Object.keys(limits)).toEqual(['concurrency'])
    expect(limits.concurrency.limit).toBeGreaterThan(0)
    expect(limits.concurrency.running).toBeGreaterThanOrEqual(0)
  })

  it('observability usage returns the three-domain breakdown + advancedAccess gate', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/observability/usage?orgId=${ORG}`, { cookie })
    const data = peelEnvelope<{
      usage: { inference: { value: number; unit: string }; training: { value: number; unit: string }; storage: { value: number; unit: string } }
      advancedAccess: { granted: boolean }
    }>(res.json())
    expect(data.usage.inference.unit).toBe('gpu-second')
    expect(data.usage.inference.value).toBeGreaterThan(0)
    expect(data.usage.storage.unit).toBe('cny')
    expect(data.advancedAccess.granted).toBe(true)
  })

  it('observability deployment status wraps {deployment:{…,name}}; the fetcher digs the bare status object', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/observability/deployments/dep_qwentest0000000000000?orgId=${ORG}`, { cookie })
    // apiFetch peels {success,data:{deployment}} → observability digs .deployment
    const dep = dig<{ deploymentId: string; name: string; state: string; health: string; gpuCount: number }>(res.json(), 'deployment')
    expect(dep?.deploymentId).toBe('dep_qwentest0000000000000')
    expect(dep?.name).toBeTruthy()
    expect(dep?.health).toBe('healthy')
  })
})

describe('inference billing lines', () => {
  it('GET /billing/inference/lines peels to the whole page object {lines,nextCursor,…}', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/billing/inference/lines?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    // apiFetch peels {success,data:{lines,nextCursor,…}} → the whole page object
    // passes the envelope peel through verbatim.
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
    // tenant wire carries no orgId
    expect(page.lines.every((l) => !('orgId' in l))).toBe(true)
  })

  it('keyset walk: cursor + echoed snapshotTime pages through without overlap', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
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
    const db = makeDb().db
    const cookie = await demoCookie(db)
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
    const db = makeDb().db
    const cookie = await demoCookie(db)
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
  it('GET /billing/eval/charges wraps {charges} — fetcher digs EvalRunCharge[], one per settled run', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/billing/eval/charges?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    // apiFetch peels {success,data:{charges:[…]}} → billing digs .charges.
    const charges = dig<{ id: string; orgId: string; runId: string; gpuType: string; gpuSeconds: number; costCny: number; createdAt: string }[]>(res.json(), 'charges')
    expect(Array.isArray(charges)).toBe(true)
    expect(charges.length).toBe(2) // two settled runs in the demo seed (contains + judge)
    // newest settled run first — the judge-seeded run's updatedAt is more recent
    expect(charges[0]!.runId).toBe('evr_judgedemo00000000000')
    const passCharge = charges.find((c) => c.runId === 'evr_passdemo00000000000')!
    expect(passCharge.costCny).toBeGreaterThan(0)
    expect(passCharge.gpuSeconds).toBeGreaterThan(0)
    // the run is the unit of sale: charge = both legs' billed total
    const run = db.evalRuns.find((r) => r.id === passCharge.runId)!
    expect(passCharge.costCny).toBeCloseTo((run.candidateSummary?.costCny ?? 0) + (run.baseSummary?.costCny ?? 0), 4)
  })

  it('failed/queued runs settle no charge', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/billing/eval/charges?orgId=${ORG}`, { cookie })
    const charges = dig<{ runId: string }[]>(res.json(), 'charges')
    expect(charges.some((c) => c.runId === 'evr_faileddemo00000000000')).toBe(false)
  })
})

describe('invoice requests', () => {
  // Seed trade numbers — see seed.ts (invoicing module demo block).
  const CONFIRMED = '2026090922001485701414001'
  const PENDING = '2026090922001485701414002'
  const INVOICED = '2026090922001485701414003'

  it('GET /billing/invoice-requests wraps {invoices} — fetcher digs the ledger array (seeded requested row renders)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/billing/invoice-requests?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const invoices = dig<{ outTradeNo: string; status: string; amountCents: number | null; invoiceNumber: string | null }[]>(res.json(), 'invoices')
    expect(Array.isArray(invoices)).toBe(true)
    expect(invoices.length).toBe(1)
    expect(invoices[0]!.outTradeNo).toBe(INVOICED)
    expect(invoices[0]!.status).toBe('requested')
    // Back-office backfill fields stay null until issued — the console renders "—".
    expect(invoices[0]!.amountCents).toBeNull()
    expect(invoices[0]!.invoiceNumber).toBeNull()
  })

  it('POST peels ok({invoice}) to the bare ledger row (status requested, amount null until issued)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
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
    const db = makeDb().db
    const cookie = await demoCookie(db)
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
  // Seed ids — see seed.ts (contract settlement demo block).
  const TERMS_CONFIRMED = 'ord_termsconfirmed000000'
  const TERMS_PAST_DUE = 'ord_termspastdue000000'

  it('GET /orders wraps {orders}; fetcher digs the array — overdue is computed (40d-old terms order flags)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/orders?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const orders = dig<{ id: string; state: string; overdue: boolean }[]>(res.json(), 'orders')
    expect(Array.isArray(orders)).toBe(true)
    expect(orders.length).toBe(4)
    expect(orders.find((o) => o.id === TERMS_PAST_DUE)?.overdue).toBe(true)
    expect(orders.find((o) => o.id === TERMS_CONFIRMED)?.overdue).toBe(false)
  })

  it('POST /orders requires no plan — the backend order schema carries neither plan nor reservationId', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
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
    const db = makeDb().db
    const cookie = await demoCookie(db)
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
    // Credit-side classification (dogfood #6): contract receipts ride kind
    // 'order-payment' so the console never renders them as wallet top-ups.
    expect(entries.filter((e) => e.direction === 'credit').every((e) => e.kind === 'order-payment')).toBe(true)
  })

  // Confirm / record-payment / licence issuance moved to operator-only /admin
  // routes (never edge-proxied — RC blocker 2026-09-27), so the mock serves no
  // tenant path for them; assert absence rather than a status code (callAsync
  // throws on unmatched routes).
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
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/orders/${TERMS_CONFIRMED}/cancel?orgId=${ORG}`, { cookie })
    expect(dig<{ state: string }>(res.json(), 'order').state).toBe('cancelled')
    const { res: again } = await callAsync(db, 'POST', `/orders/${TERMS_CONFIRMED}/cancel?orgId=${ORG}`, { cookie })
    expect(again.statusCode).toBe(409)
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
    const otherOrg = dig<{ id: string }[]>(orgsRes.json(), 'orgs')[0]!.id

    const { res } = await callAsync(db, 'GET', `/models/mdl_qwentest000000000000000?orgId=${otherOrg}`, { cookie })
    expect(res.statusCode).toBe(404)
    expect((res.json() as { error: { code: string } }).error.code).toBe('model-registry.MODEL_NOT_FOUND')
  })
})

describe('hub import (ADR-0026)', () => {
  it('POST /hub-import/models creates model+version(source=hub, stagedAt=null); envelope-peel keeps the multi-part payload', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/hub-import/models?orgId=${ORG}`, {
      cookie,
      body: { source: 'https://modelscope.cn/models/Qwen/Qwen3.8-0.6B-Instruct' },
    })
    expect(res.statusCode).toBe(200)
    // {success,data:{model, version, hubRef, stagedFiles, …}} — the envelope peel
    // keeps the whole multi-part payload; resources/hubImport returns it verbatim.
    const data = peelEnvelope<{
      model: { id: string; name: string }
      version: { id: string; source?: string; hubRef?: string; stagedAt?: string | null }
      hubRef: string
      stagedFiles: number
      hubFiles: number
      durationMs: number
    }>(res.json())
    expect(data.model.name).toBe('Qwen3.8-0.6B-Instruct')
    expect(data.version.source).toBe('hub')
    expect(data.version.stagedAt).toBeNull()
    expect(data.version.hubRef).toContain('@')
    expect(data.hubRef).toContain('@')
    expect(data.stagedFiles).toBeGreaterThan(0)
    expect(data.hubFiles).toBeGreaterThan(0)
    expect(data.durationMs).toBeGreaterThanOrEqual(0)
    expect(dig<{ id: string }>(res.json(), 'model').id).toBe(data.model.id)
  }, 10_000)

  it('repoId-only source is accepted (name override wins); a non-repo source is 400 HUB_INVALID_SOURCE', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const okImport = await callAsync(db, 'POST', `/hub-import/models?orgId=${ORG}`, {
      cookie,
      body: { source: 'Qwen/Qwen3.8-0.6B-Instruct', name: 'hub-q' },
    })
    expect(okImport.res.statusCode).toBe(200)
    const data = peelEnvelope<{ model: { name: string }; version: { hubRef?: string } }>(okImport.res.json())
    expect(data.model.name).toBe('hub-q')
    expect(data.version.hubRef).toBe('Qwen/Qwen3.8-0.6B-Instruct@master')

    const bad = await callAsync(db, 'POST', `/hub-import/models?orgId=${ORG}`, { cookie, body: { source: 'not-a-repo' } })
    expect(bad.res.statusCode).toBe(400)
    expect((bad.res.json() as { error: { code: string } }).error.code).toBe('hub-import.HUB_INVALID_SOURCE')
  }, 10_000)

  it('pin: unpinned hub version gains stagedAt; re-pin is alreadyPinned; upload version is 409 HUB_PIN_NOT_APPLICABLE', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)

    const first = await callAsync(db, 'POST', `/hub-import/versions/ver_hubv2unpinned000000/pin?orgId=${ORG}`, { cookie })
    expect(first.res.statusCode).toBe(200)
    const pinData = peelEnvelope<{ alreadyPinned: boolean; newlyStaged: { files: number; bytes: number }; version: { stagedAt?: string | null } }>(first.res.json())
    expect(pinData.alreadyPinned).toBe(false)
    expect(pinData.newlyStaged.files).toBeGreaterThan(0)
    expect(pinData.newlyStaged.bytes).toBeGreaterThan(0)
    expect(pinData.version.stagedAt).toBeTruthy()

    const again = await callAsync(db, 'POST', `/hub-import/versions/ver_hubv2unpinned000000/pin?orgId=${ORG}`, { cookie })
    expect(again.res.statusCode).toBe(200)
    const againData = peelEnvelope<{ alreadyPinned: boolean; newlyStaged: { files: number } }>(again.res.json())
    expect(againData.alreadyPinned).toBe(true)
    expect(againData.newlyStaged.files).toBe(0)

    const na = await callAsync(db, 'POST', `/hub-import/versions/ver_qwenv10000000000000000/pin?orgId=${ORG}`, { cookie })
    expect(na.res.statusCode).toBe(409)
    expect((na.res.json() as { error: { code: string } }).error.code).toBe('hub-import.HUB_PIN_NOT_APPLICABLE')
  })

  it('unstaged hub versions 409 on training submit until pinned (pin-first hint code)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)

    const t = await callAsync(db, 'POST', `/training/jobs?orgId=${ORG}`, {
      cookie,
      body: { baseModelId: 'mdl_hubqwen00000000000000', baseVersionId: 'ver_hubv2unpinned000000', datasetId: 'ds_sftdemo000000000000000', method: 'sft', gpuType: 'A100-80G', gpuCount: 1 },
    })
    expect(t.res.statusCode).toBe(409)
    expect((t.res.json() as { error: { code: string } }).error.code).toBe('training-lifecycle.BASE_VERSION_NOT_STAGED')
  })
})

describe('acquisition — deposit-gated referral (ADR-0042)', () => {
  const INVITER = 'f47ac10b-58cc-4372-a567-0e02b2c3d479' // seeded phantom org

  it('POST /acquisition/referral-bind binds once, then answers existing — a refusal is never a 5xx', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)

    const first = await callAsync(db, 'POST', `/acquisition/referral-bind?orgId=${ORG}`, {
      cookie,
      body: { code: INVITER, channel: 'referral', source: 'togence-blog' },
    })
    expect(first.res.statusCode).toBe(200)
    const bound = peelEnvelope<{ bound: boolean; inviterOrgId: string | null; reason: string }>(first.res.json())
    expect(bound).toMatchObject({ bound: true, inviterOrgId: INVITER, reason: 'bound' })
    expect(db.referralBindings[0]).toMatchObject({ orgId: ORG, inviterOrgId: INVITER, channel: 'referral', source: 'togence-blog' })
    // Binding moves no money — the grant ledger stays empty until a top-up.
    expect(db.creditGrants.length).toBe(0)

    // Idempotent: the second call is the recorded no-op, still a 200 decision.
    const again = await callAsync(db, 'POST', `/acquisition/referral-bind?orgId=${ORG}`, {
      cookie,
      body: { code: INVITER },
    })
    expect(again.res.statusCode).toBe(200)
    expect(peelEnvelope<{ bound: boolean; reason: string }>(again.res.json())).toMatchObject({ bound: false, reason: 'existing' })
    expect(db.referralBindings.length).toBe(1)

    // GET /acquisition/referral reports the bound inviter; the mock has no
    // top-up flow so the invitee reward row never opens.
    const state = await callAsync(db, 'GET', `/acquisition/referral?orgId=${ORG}`, { cookie })
    expect(state.res.statusCode).toBe(200)
    expect(
      peelEnvelope<{ inviterOrgId: string | null; reward: unknown; inviterRewardCount: number }>(state.res.json()),
    ).toEqual({ orgId: ORG, inviterOrgId: INVITER, reward: null, inviterRewardCount: 0 })
  })

  it('refusals are 200 decisions: self-referral and unknown inviter write nothing', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)

    // The demo org id is not a uuid, so seed a uuid-shaped org id by pushing
    // a row then pointing the org's own code at itself via a fresh binding
    // target: simplest self-referral is code === the ?orgId= itself — but
    // org_acme… isn't a uuid. Exercise the self path against the phantom
    // inviter instead: bind INVITER to INVITER.
    const self = await callAsync(db, 'POST', `/acquisition/referral-bind?orgId=${INVITER}`, {
      cookie,
      body: { code: INVITER },
    })
    expect(self.res.statusCode).toBe(200)
    expect(peelEnvelope<{ bound: boolean; reason: string }>(self.res.json())).toMatchObject({
      bound: false,
      reason: 'self_referral',
    })

    const unknown = await callAsync(db, 'POST', `/acquisition/referral-bind?orgId=${ORG}`, {
      cookie,
      body: { code: '11111111-2222-3333-4444-555555555555' },
    })
    expect(unknown.res.statusCode).toBe(200)
    expect(peelEnvelope<{ bound: boolean; reason: string }>(unknown.res.json())).toMatchObject({
      bound: false,
      reason: 'unknown_inviter',
    })
    expect(db.referralBindings.length).toBe(0)

    // A non-uuid code is a contract-level 400, not a refusal decision.
    const bad = await callAsync(db, 'POST', `/acquisition/referral-bind?orgId=${ORG}`, { cookie, body: { code: 'acme' } })
    expect(bad.res.statusCode).toBe(400)
    expect((bad.res.json() as { error: { code: string } }).error.code).toBe('core.INVALID_ARGUMENT')
  })

  it('POST /acquisition/referral-bind without ?orgId= is a 400 core.INVALID_ARGUMENT', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', '/acquisition/referral-bind', { cookie, body: { code: INVITER } })
    expect(res.statusCode).toBe(400)
    expect((res.json() as { error: { code: string } }).error.code).toBe('core.INVALID_ARGUMENT')
  })
})

describe('notifications inbox (hub §8.3)', () => {
  type InboxItem = { id: string; readAt: string | null; data: { actionUrl?: string } | null }
  const inbox = (body: unknown) =>
    peelEnvelope<{ inbox: InboxItem[]; nextCursor: string | null; unreadTotal: number }>(body)

  it('GET /notifications/inbox peels to {inbox, nextCursor, unreadTotal} — newest first, the action riding data.actionUrl', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/notifications/inbox?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const page = inbox(res.json())
    expect(page.inbox.length).toBe(3)
    expect(page.nextCursor).toBeNull()
    // unreadTotal = the org-wide unread badge count (2 unread in seed).
    expect(page.unreadTotal).toBe(2)
    // Newest first: the 2h-old milestone lands last.
    expect(page.inbox[2]!.id).toBe('ntf_billing00000000000000')
    // The reminder's call to action rides data.actionUrl verbatim (inApp.url is never served).
    const reminder = page.inbox.find((n) => n.id === 'ntf_poolreminder0000000')
    expect(reminder?.data?.actionUrl).toBe('/billing?topup=19.00')
  })

  it('status= filters the page; cursor walks the remainder', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)

    const unread = await callAsync(db, 'GET', `/notifications/inbox?orgId=${ORG}&status=unread`, { cookie })
    const unreadPage = inbox(unread.res.json())
    expect(unreadPage.inbox.length).toBe(2)
    expect(unreadPage.inbox.every((n) => n.readAt === null)).toBe(true)
    expect(unreadPage.unreadTotal).toBe(2)

    const read = await callAsync(db, 'GET', `/notifications/inbox?orgId=${ORG}&status=read`, { cookie })
    const readPage = inbox(read.res.json())
    expect(readPage.inbox.map((n) => n.id)).toEqual(['ntf_deploy000000000000000'])
    // status=read still reports the unread badge number — not a page statistic.
    expect(readPage.unreadTotal).toBe(2)

    const page1 = await callAsync(db, 'GET', `/notifications/inbox?orgId=${ORG}&limit=2`, { cookie })
    const p1 = inbox(page1.res.json())
    expect(p1.inbox.length).toBe(2)
    expect(p1.nextCursor).toBe(p1.inbox[1]!.id)
    const page2 = await callAsync(db, 'GET', `/notifications/inbox?orgId=${ORG}&limit=2&cursor=${p1.nextCursor}`, { cookie })
    const p2 = inbox(page2.res.json())
    expect(p2.inbox.map((n) => n.id)).toEqual(['ntf_billing00000000000000'])
    expect(p2.nextCursor).toBeNull()
  })

  it('POST /notifications/inbox/:id/read is idempotent; a foreign id is a 404', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)

    const mark = await callAsync(db, 'POST', `/notifications/inbox/ntf_poolreminder0000000/read?orgId=${ORG}`, { cookie })
    expect(mark.res.statusCode).toBe(200)
    expect(peelEnvelope<{ read: boolean }>(mark.res.json())).toEqual({ read: true })

    const again = await callAsync(db, 'POST', `/notifications/inbox/ntf_poolreminder0000000/read?orgId=${ORG}`, { cookie })
    expect(again.res.statusCode).toBe(200)

    const unread = await callAsync(db, 'GET', `/notifications/inbox?orgId=${ORG}&status=unread`, { cookie })
    const unreadPage = inbox(unread.res.json())
    expect(unreadPage.inbox.map((n) => n.id)).toEqual(['ntf_billing00000000000000'])
    // Marking one read drops the org-wide unread count with it.
    expect(unreadPage.unreadTotal).toBe(1)

    const foreign = await callAsync(db, 'POST', `/notifications/inbox/ntf_nope/read?orgId=${ORG}`, { cookie })
    expect(foreign.res.statusCode).toBe(404)
    expect((foreign.res.json() as { error: { code: string } }).error.code).toBe('notifications.NOT_FOUND')
  })

  it('no session → 401; no orgId → 400 (the caller never names a recipient)', async () => {
    const db = makeDb().db
    const anon = await callAsync(db, 'GET', `/notifications/inbox?orgId=${ORG}`)
    expect(anon.res.statusCode).toBe(401)
    const cookie = await demoCookie(db)
    const noOrg = await callAsync(db, 'GET', '/notifications/inbox', { cookie })
    expect(noOrg.res.statusCode).toBe(400)
  })
})

describe('session enforcement (mock middleware — dogfood #5)', () => {
  /** Drives the REAL middleware — testkit's call() builds ctx directly and
   *  would bypass the gate. The fake req is an empty async-iterable so
   *  readBody() terminates on the POST legs. */
  async function mwCall(db: Db, method: string, path: string, opts: { cookie?: Record<string, string> } = {}) {
    const res = new FakeRes()
    const headers: Record<string, string> = {}
    if (opts.cookie) headers.cookie = Object.entries(opts.cookie).map(([k, v]) => `${k}=${v}`).join('; ')
    const req = {
      method,
      url: path,
      headers,
      [Symbol.asyncIterator]: async function* () {},
    } as unknown as IncomingMessage
    const middleware = createMockMiddleware(db)
    try {
      let passthrough = false
      await middleware(req, res as unknown as ServerResponse, () => {
        passthrough = true
      })
      return { res, passthrough }
    } finally {
      middleware.stop()
    }
  }

  it('protected prefixes 401 auth.UNAUTHENTICATED without a session (real-backend parity)', async () => {
    const db = makeDb().db
    for (const path of [`/api/models?orgId=${ORG}`, `/api/api-keys?orgId=${ORG}`, `/api/deployments?orgId=${ORG}`, `/api/balances?orgId=${ORG}`, '/api/orgs']) {
      const { res } = await mwCall(db, 'GET', path)
      expect(res.statusCode, path).toBe(401)
      expect(res.json()).toMatchObject({ success: false, error: { code: 'auth.UNAUTHENTICATED' } })
    }
  })

  it('the demo session passes, and the public carve-outs stay open', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const models = await mwCall(db, 'GET', `/api/models?orgId=${ORG}`, { cookie })
    expect(models.res.statusCode).toBe(200)
    expect(models.passthrough).toBe(false)

    for (const path of ['/ready', '/health', '/api/announcements']) {
      const { res } = await mwCall(db, 'GET', path)
      expect(res.statusCode, path).toBe(200)
    }
    // /v1/* is public at the gate — the gateway enforces its own Bearer sk-*
    // auth and answers in its own dialect (SaasKit envelope, api-keys.* code).
    const gw = await mwCall(db, 'POST', '/api/v1/chat/completions')
    expect(gw.res.statusCode).toBe(401)
    expect((gw.res.json() as { error?: { code?: string } }).error?.code).toBe('api-keys.KEY_MISSING')
  })
})
