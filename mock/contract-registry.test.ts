// Contract tests (model-registry slice — split from contract.test.ts, #37): every
// mock response must survive the frontend's own standard envelope peel, then
// yield the documented key the matching resource fetcher digs.

import { beforeEach, describe, expect, it } from 'vitest'
import { peelEnvelope } from '../src/lib/transport'
import { callAsync, makeDb, demoCookie, ORG, dig, errorCode } from './testkit'
import type { VersionFileList } from '../src/lib/resources/artifacts'
import type { Db } from './rows'

let db: Db
let cookie: Record<string, string>

beforeEach(async () => {
  db = makeDb().db
  cookie = await demoCookie(db)
})

describe('model registry & gpu', () => {
  it('GET /models wraps {models,total} — total is the org count, not the page size', async () => {
    const { res } = await callAsync(db, 'GET', `/models?orgId=${ORG}`, { cookie })
    const page = peelEnvelope<{ models: { id: string; orgId: string; name: string; description?: string | null; lifecycleState: string }[]; total: number }>(res.json())
    expect(page.models.length).toBeGreaterThan(0)
    expect(page.total).toBe(page.models.length)
    expect(page.models[0]!.orgId).toBe(ORG)
    expect(['active', 'deprecated', 'deleted']).toContain(page.models[0]!.lifecycleState)
    // Issue #86: seeded mock descriptions must already be clean at the data source (no fixture '(seeded)' markers).
    for (const m of page.models) expect(m.description ?? '').not.toMatch(/\(seeded\b/i)

    // limit caps the page; total still reports the full org-scoped count.
    const capped = await callAsync(db, 'GET', `/models?orgId=${ORG}&limit=1`, { cookie })
    const cappedPage = peelEnvelope<{ models: unknown[]; total: number }>(capped.res.json())
    expect(cappedPage.models.length).toBe(1)
    expect(cappedPage.total).toBe(page.total)
  })

  it('gh #79 — DELETE /models/:id soft-deletes: the list drops the row, the reads still answer it', async () => {
    type ListPage = { models: { id: string; lifecycleState: string }[]; total: number }
    const before = peelEnvelope<ListPage>((await callAsync(db, 'GET', `/models?orgId=${ORG}`, { cookie })).res.json())
    expect(before.models.length).toBeGreaterThan(1) // so "the list drops it" is observable
    const id = before.models[0]!.id

    const del = await callAsync(db, 'DELETE', `/models/${id}?orgId=${ORG}`, { cookie })
    expect(del.res.statusCode).toBe(200)
    expect(peelEnvelope<{ deleted: boolean }>(del.res.json())).toEqual({ deleted: true })

    const after = peelEnvelope<ListPage>((await callAsync(db, 'GET', `/models?orgId=${ORG}`, { cookie })).res.json())
    expect(after.models.some((m) => m.id === id)).toBe(false)
    expect(after.total).toBe(before.total - 1)

    // Parity with the backend, which is the whole point of the soft delete:
    // getModel() and listVersions() both gate on an UNFILTERED read, so a
    // deleted model stays addressable by id (only the list filters). The mock
    // used to 404 it, which made the row look destroyed in dev.
    const detail = await callAsync(db, 'GET', `/models/${id}?orgId=${ORG}`, { cookie })
    expect(detail.res.statusCode).toBe(200)
    expect(peelEnvelope<{ model: { lifecycleState: string } }>(detail.res.json()).model.lifecycleState).toBe('deleted')
    const versions = await callAsync(db, 'GET', `/models/${id}/versions?orgId=${ORG}`, { cookie })
    expect(versions.res.statusCode).toBe(200)

    // Idempotent like the backend's predicate-free UPDATE, and org-scoped: an
    // unknown id is the same 404 shape as a foreign one.
    expect((await callAsync(db, 'DELETE', `/models/${id}?orgId=${ORG}`, { cookie })).res.statusCode).toBe(200)
    const missing = await callAsync(db, 'DELETE', `/models/mdl_neverseeded0000000?orgId=${ORG}`, { cookie })
    expect(missing.res.statusCode).toBe(404)
    expect(errorCode(missing.res)).toBe('model-registry.MODEL_NOT_FOUND')
  })

  it('gh #80 — DELETE /datasets/:id is idempotent, org-scoped, and hides all public reads', async () => {
    type ListPage = { datasets: { id: string; manifestUri: string }[]; total: number }
    const before = peelEnvelope<ListPage>((await callAsync(db, 'GET', `/datasets?orgId=${ORG}`, { cookie })).res.json())
    const target = before.datasets[0]!
    expect(target).toBeDefined()

    const foreignOrg = db.orgs.find((o) => o.id !== ORG)!.id
    db.datasets.push({ ...db.datasets.find((d) => d.id === target.id)!, id: 'ds_foreign00000000000', orgId: foreignOrg })
    const foreign = await callAsync(db, 'DELETE', `/datasets/ds_foreign00000000000?orgId=${ORG}`, { cookie })
    expect(foreign.res.statusCode).toBe(404)
    expect(errorCode(foreign.res)).toBe('training-lifecycle.DATASET_NOT_FOUND')
    expect(db.datasets.find((d) => d.id === 'ds_foreign00000000000')?.deletedAt).toBeFalsy()

    const del = await callAsync(db, 'DELETE', `/datasets/${target.id}?orgId=${ORG}`, { cookie })
    expect(del.res.statusCode).toBe(200)
    expect(peelEnvelope<{ deleted: boolean }>(del.res.json())).toEqual({ deleted: true })
    const row = db.datasets.find((d) => d.id === target.id)!
    const deletedAt = row.deletedAt
    expect(deletedAt).toBeTruthy()
    expect(row.manifestUri).toBe(target.manifestUri)

    expect((await callAsync(db, 'DELETE', `/datasets/${target.id}?orgId=${ORG}`, { cookie })).res.statusCode).toBe(200)
    expect(row.deletedAt).toBe(deletedAt)

    const after = peelEnvelope<ListPage>((await callAsync(db, 'GET', `/datasets?orgId=${ORG}`, { cookie })).res.json())
    expect(after.datasets.some((d) => d.id === target.id)).toBe(false)
    expect(after.total).toBe(before.total - 1)
    const detail = await callAsync(db, 'GET', `/datasets/${target.id}?orgId=${ORG}`, { cookie })
    expect(detail.res.statusCode).toBe(404)
    expect(errorCode(detail.res)).toBe('training-lifecycle.DATASET_NOT_FOUND')

    const missing = await callAsync(db, 'DELETE', `/datasets/ds_neverseeded0000000?orgId=${ORG}`, { cookie })
    expect(missing.res.statusCode).toBe(404)
    expect(errorCode(missing.res)).toBe('training-lifecycle.DATASET_NOT_FOUND')
  })

  it('datasets/jobs/runs/deployments carry the same {…,total} — total honors filters, not limit', async () => {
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
    expect(depPage.total).toBe(6) // gh #278 added the two pinned warming rows (derived + measured)

    // The deployments list honors ?state= too — total follows the FILTER (the
    // per-state count probe reads that total), and limit never caps it.
    const failedDeps = await callAsync(db, 'GET', `/deployments?orgId=${ORG}&state=failed`, { cookie })
    const failedPage = peelEnvelope<{ deployments: { state: string }[]; total: number }>(failedDeps.res.json())
    expect(failedPage.deployments.length).toBe(2)
    expect(failedPage.deployments.every((d) => d.state === 'failed')).toBe(true)
    expect(failedPage.total).toBe(2)

    const readyDeps = await callAsync(db, 'GET', `/deployments?orgId=${ORG}&state=ready&limit=1`, { cookie })
    const readyPage = peelEnvelope<{ deployments: { state: string }[]; total: number }>(readyDeps.res.json())
    expect(readyPage.deployments.length).toBe(1)
    expect(readyPage.deployments[0]!.state).toBe('ready')
    expect(readyPage.total).toBe(1)

    // An unknown enum value is a PARSE failure → 400, never a silent empty page.
    const badState = await callAsync(db, 'GET', `/deployments?orgId=${ORG}&state=nope`, { cookie })
    expect(badState.res.statusCode).toBe(400)
    expect(errorCode(badState.res)).toBe('core.INVALID_ARGUMENT')
  })

  it('GET /gpu/catalog publishes the catalog with no price fields (the platform surface)', async () => {
    const { res } = await callAsync(db, 'GET', `/gpu/catalog?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    // The envelope peel leaves {catalog} — the route's own shape.
    const inner = dig<{ specs: Array<{ id?: string; name?: string; vramGb?: number }>; offerings: Record<string, unknown[]>; lastRefreshedAt: string }>(res.json(), 'catalog')
    expect(Array.isArray(inner.specs)).toBe(true)
    expect(inner.specs.length).toBeGreaterThanOrEqual(4)
    expect(inner.lastRefreshedAt).toBeTruthy()
    // Tenant-wire offerings carry {spec, preemptible} only — no providerId, no
    // pricePerGpuHour (upstream confidentiality).
    for (const offerings of Object.values(inner.offerings)) {
      for (const offering of offerings) {
        expect(offering).not.toHaveProperty('providerId')
        expect(offering).not.toHaveProperty('pricePerGpuHour')
        expect(offering).not.toHaveProperty('pricePerSecond')
      }
    }
  })

  // The metered sizing routes are GONE from the mock: the console's deploy
  // path is reserved-only, so it never sizes a machine and never asks for a
  // monthly card-hour quote. The serverless estimate is a tenant-visible
  // surface and keeps its own contract (mock/contract-deploy.test.ts).

})

describe('upload flow', () => {
  it('init-upload → same-origin uploadUrl → complete dedups by sha256', async () => {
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

  it('the legal body creates the version available, carrying the base\'s detection (ADR-0051 / ADR-0045)', async () => {
    const sha = 'e'.repeat(64)
    db.blobs.set(sha, { sha256: sha, orgId: ORG, sizeBytes: 1024, refcount: 1, createdAt: new Date().toISOString() })
    const created = await callAsync(db, 'POST', `/models/mdl_llamademo0000000000000/versions?orgId=${ORG}`, {
      cookie,
      body: {
        blobs: [{ sha256: sha, size: 1024, originalPath: 'a.safetensors' }],
        lineageType: 'fine_tune',
        parentVersionId: 'ver_llamav100000000000000',
      },
    })
    expect(created.res.statusCode).toBe(200)
    // apiFetch peels {success,data:{version,…}} → resources/models digs .version.
    const version = dig<{ id: string; lifecycleState: string; lineageType: string; detectionResult: { family: string } | null }>(created.res.json(), 'version')
    expect(version?.lifecycleState).toBe('available')
    expect(version?.lineageType).toBe('fine_tune')
    // The adapter inherits its base's detection verbatim.
    expect(version?.detectionResult?.family).toBe('llama')
  })

  it('the retired weight body is refused: a manifestUri-only body is 400 core.INVALID_ARGUMENT (ADR-0051)', async () => {
    // Base weights enter as hub links, never as uploads — so the version route
    // has exactly ONE legal body, and the old manifestUri shape is a schema
    // 400 for every session (the operator escape hatch went with it).
    const created = await callAsync(db, 'POST', `/models/mdl_qwentest000000000000000/versions?orgId=${ORG}`, {
      cookie,
      body: { orgId: ORG, manifestUri: 'models/x/9/manifest.json', tag: 'v9' },
    })
    expect(created.res.statusCode).toBe(400)
    expect((created.res.json() as { error: { code: string } }).error.code).toBe('core.INVALID_ARGUMENT')
  })

  it('console adapter body creates the version: fine_tune + parentVersionId, inherited detection (ADR-0045)', async () => {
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
    const version = dig<{ versionNumber: number; lifecycleState: string; lineageType: string; parentVersionId: string; detectionResult: { family: string; parameterCount: number } | null; detectedAt: string | null; createdAt: string }>(created.res.json(), 'version')
    expect(version.lifecycleState).toBe('available')
    expect(version.lineageType).toBe('fine_tune')
    expect(version.parentVersionId).toBe('ver_llamav100000000000000')
    const parent = db.versions.find((v) => v.id === 'ver_llamav100000000000000')!
    expect(version.detectionResult).toEqual(parent.detectionResult)
    // The inherited fact keeps the BASE's date — a copy never stamps the copy
    // time (the backend's rule, gh #249).
    expect(version.detectedAt).toBe(parent.detectedAt)
    expect(version.detectedAt).not.toBe(version.createdAt)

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
      body: { blobs: [{ sha256: 'd'.repeat(64), size: 1, originalPath: 'w' }], lineageType: 'fine_tune', parentVersionId: 'ver_llamav100000000000000' },
    })
    expect(missing.res.statusCode).toBe(404)
    expect((missing.res.json() as { error: { code: string } }).error.code).toBe('artifact-storage.BLOB_NOT_FOUND')
  })
})

describe('hub import (ADR-0026)', () => {
  it('POST /hub-import/models creates model+version(source=hub); envelope-peel keeps the multi-part payload', async () => {
    const { res } = await callAsync(db, 'POST', `/hub-import/models?orgId=${ORG}`, {
      cookie,
      body: { source: 'https://modelscope.cn/models/Qwen/Qwen3.8-0.6B-Instruct' },
    })
    expect(res.statusCode).toBe(200)
    // {success,data:{model, version, hubRef, stagedFiles, …}} — the envelope peel
    // keeps the whole multi-part payload; resources/hubImport returns it verbatim.
    const data = peelEnvelope<{
      model: { id: string; name: string }
      version: { id: string; source?: string; hubRef?: string }
      hubRef: string
      stagedFiles: number
      hubFiles: number
      durationMs: number
    }>(res.json())
    expect(data.model.name).toBe('Qwen3.8-0.6B-Instruct')
    expect(data.version.source).toBe('hub')
    expect(data.version.hubRef).toContain('@')
    expect(data.hubRef).toContain('@')
    expect(data.stagedFiles).toBeGreaterThan(0)
    expect(data.hubFiles).toBeGreaterThan(0)
    expect(data.durationMs).toBeGreaterThanOrEqual(0)
    expect(dig<{ id: string }>(res.json(), 'model').id).toBe(data.model.id)
  }, 10_000)

  it('repoId-only source is accepted (name override wins); a non-repo source is 400 HUB_INVALID_SOURCE', async () => {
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

  it('a hub base trains with no staging step (gh #198 — the node pulls weights from the live upstream)', async () => {
    const t = await callAsync(db, 'POST', `/training/jobs?orgId=${ORG}`, {
      cookie,
      body: { baseModelId: 'mdl_hubqwen00000000000000', baseVersionId: 'ver_hubv2trainbase000000', datasetId: 'ds_sftdemo000000000000000', method: 'lora' },
    })
    expect(t.res.statusCode).toBe(200)
    const data = peelEnvelope<{ job: { state: string; baseVersionId: string } }>(t.res.json())
    expect(data.job.state).toBe('queued')
    expect(data.job.baseVersionId).toBe('ver_hubv2trainbase000000')
  })
})

// gh #198 的取回出口。断的是「前端那份手写类型（resources/artifacts 的 VersionFile/List）
// 与 mock 服务端的 manifest 派生一致」，不是复刻后端 —— 后端契约在 openapi.yaml 的 /files 段。
describe('manifest retrieval (gh #198)', () => {
  it('a version with a manifest lists its blobs with a readable filename and a same-origin GET url', async () => {
    const { res } = await callAsync(db, 'GET', `/artifacts/manifests/mdl_hubqwen00000000000000/ver_hubv1default00000000/files?orgId=${ORG}`, { cookie })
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
    const files = await callAsync(db, 'GET', `/artifacts/manifests/mdl_hubqwen00000000000000/ver_hubv1default00000000/files?orgId=${ORG}`, { cookie })
    const manifest = await callAsync(db, 'GET', `/artifacts/manifests/mdl_hubqwen00000000000000/ver_hubv1default00000000?orgId=${ORG}`, { cookie })
    const listed = peelEnvelope<VersionFileList>(files.res.json()).files.map((f) => f.sha256).sort()
    const declared = dig<{ blobs: { sha256: string }[] }>(manifest.res.json(), 'manifest').blobs.map((b) => b.sha256).sort()
    expect(listed).toEqual(declared)
  })

  it('no manifest for the version → 404 MANIFEST_NOT_FOUND', async () => {
    const { res } = await callAsync(db, 'GET', `/artifacts/manifests/mdl_hubqwen00000000000000/ver_does_not_exist/files?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(404)
    expect((res.json() as { error: { code: string } }).error.code).toBe('artifact-storage.MANIFEST_NOT_FOUND')
  })
})
