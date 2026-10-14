// Contract tests (model-registry slice — split from contract.test.ts, #37): every
// mock response must survive the frontend's own standard envelope peel, then
// yield the documented key the matching resource fetcher digs.

import { describe, expect, it } from 'vitest'
import { peelEnvelope } from '../src/lib/transport'
import { peelGpuCatalog } from '../src/lib/resources/gpu'
import { callAsync, makeDb, demoCookie, ORG, dig } from './testkit'
import type { VersionFileList } from '../src/lib/resources/artifacts'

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
    expect(rPage.total).toBe(4) // seed: contains + judge + single-mode + failed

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

    // Write-once dedup (audit A1): a stored blob gets no new signed URL —
    // single-shot and multipart init both answer exists:true with null handles.
    const again = await callAsync(db, 'POST', `/artifacts/blobs/init-upload?orgId=${ORG}`, {
      cookie,
      body: { blobKey: sha },
    })
    const againBody = peelEnvelope<{ uploadUrl: string | null; blobKey: string; exists: boolean }>(again.res.json())
    expect(againBody).toMatchObject({ uploadUrl: null, exists: true, blobKey: `blobs/${sha}` })

    const mpu = await callAsync(db, 'POST', `/artifacts/blobs/multipart/init?orgId=${ORG}`, {
      cookie,
      body: { blobKey: sha, sizeBytes: 250 },
    })
    const mpuBody = peelEnvelope<{ uploadId: string | null; key: string; exists: boolean }>(mpu.res.json())
    expect(mpuBody).toMatchObject({ uploadId: null, exists: true, key: `blobs/${sha}` })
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

  it('an unstaged hub base trains without a pin (gh #198 — the node pulls weights from the live upstream)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)

    const t = await callAsync(db, 'POST', `/training/jobs?orgId=${ORG}`, {
      cookie,
      body: { baseModelId: 'mdl_hubqwen00000000000000', baseVersionId: 'ver_hubv2unpinned000000', datasetId: 'ds_sftdemo000000000000000', method: 'lora', gpuType: 'A100-80G', gpuCount: 1 },
    })
    expect(t.res.statusCode).toBe(200)
    const data = peelEnvelope<{ job: { state: string; baseVersionId: string } }>(t.res.json())
    expect(data.job.state).toBe('queued')
    expect(data.job.baseVersionId).toBe('ver_hubv2unpinned000000')
  })
})

// gh #198 的取回出口。断的是「前端那份手写类型（resources/artifacts 的 VersionFile/List）
// 与 mock 服务端的 manifest 派生一致」，不是复刻后端 —— 后端契约在 openapi.yaml 的 /files 段。
describe('manifest retrieval (gh #198)', () => {
  it('a pinned version lists its blobs with a readable filename and a same-origin GET url', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/artifacts/manifests/mdl_hubqwen00000000000000/ver_hubv1pinned00000000/files?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const body = peelEnvelope<VersionFileList>(res.json())
    expect(body.files.length).toBeGreaterThan(0)
    for (const f of body.files) {
      expect(f.originalPath, 'originalPath 是落地文件名，缺了它下载就只剩 64 位十六进制').toBeTruthy()
      expect(f.sha256).toMatch(/^[a-f0-9]{64}$/)
      expect(f.size).toBeGreaterThan(0)
      expect(f.url.startsWith('/__mock/blob/')).toBe(true)
    }
    expect(body.expiresInSec).toBe(3600)
    expect(Date.parse(body.expiresAt)).toBeGreaterThan(Date.now())
  })

  it('the listed files and the manifest endpoint agree on what a version holds', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const files = await callAsync(db, 'GET', `/artifacts/manifests/mdl_hubqwen00000000000000/ver_hubv1pinned00000000/files?orgId=${ORG}`, { cookie })
    const manifest = await callAsync(db, 'GET', `/artifacts/manifests/mdl_hubqwen00000000000000/ver_hubv1pinned00000000?orgId=${ORG}`, { cookie })
    const listed = peelEnvelope<VersionFileList>(files.res.json()).files.map((f) => f.sha256).sort()
    const declared = dig<{ blobs: { sha256: string }[] }>(manifest.res.json(), 'manifest').blobs.map((b) => b.sha256).sort()
    expect(listed).toEqual(declared)
  })

  it('no manifest for the version → 404 MANIFEST_NOT_FOUND', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/artifacts/manifests/mdl_hubqwen00000000000000/ver_does_not_exist/files?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(404)
    expect((res.json() as { error: { code: string } }).error.code).toBe('artifact-storage.MANIFEST_NOT_FOUND')
  })
})
