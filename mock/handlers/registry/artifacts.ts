// Artifact storage — blob init/complete + multipart sessions + manifests.
// Split from handlers/registry.ts (#37).

import { fail, ok, type Route } from '../../router'
import { isoNow } from '../../db'
import { bodyObject, fakeManifest, notFoundInOrg, resolveOrg } from '../util'

export const registryArtifactRoutes: Route[] = [
  // ── Artifacts ──
  {
    method: 'POST',
    pattern: '/artifacts/blobs/init-upload',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      // Wire contract: request carries {blobKey: <sha256hex>} (frontend sends the
      // bare sha; backend returns the prefixed blobs/{sha256} as blobKey).
      const blobKey = typeof b.blobKey === 'string' ? b.blobKey : ''
      if (!/^[a-f0-9]{64}$/.test(blobKey)) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'blobKey must be 64 lowercase hex chars', { param: 'blobKey' })
        return
      }
      // Write-once dedup (backend audit A1): an already-stored blob gets no
      // PUT — the frontend skips straight to complete. A new blob's PUT is
      // signed overwrite:deny on the real backend; the mock signs no
      // condition, so requiredHeaders is empty (the FE echoes it verbatim
      // either way).
      if (ctx.db.blobs.has(blobKey)) {
        ok(ctx, 200, { uploadUrl: null, requiredHeaders: {}, blobKey: `blobs/${blobKey}`, exists: true })
        return
      }
      // uploadUrl is same-origin relative; the mock middleware accepts the PUT at
      // /__mock/blob/:sha (the real dev S3 mock hands out an unreachable fake-AWS URL).
      ok(ctx, 200, { uploadUrl: `/__mock/blob/${blobKey}`, requiredHeaders: {}, blobKey: `blobs/${blobKey}`, exists: false })
    },
  },
  {
    method: 'POST',
    pattern: '/artifacts/blobs/complete',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      const sha256 = typeof b.sha256 === 'string' ? b.sha256 : ''
      const existing = ctx.db.blobs.get(sha256)
      if (!existing) {
        fail(ctx, 404, 'artifact-storage.BLOB_NOT_FOUND', 'PUT the blob before complete (dedup by sha256)')
        return
      }
      existing.refcount += 1
      ok(ctx, 200, { blob: { sha256, size: b.size ?? existing.sizeBytes, originalPath: b.originalPath ?? null } })
    },
  },

  // ── Artifacts: multipart ── (frontend-contract.md §7.1 — part PUTs land in the
  // middleware sink at /__mock/blob-part/:uploadId/:partNumber, which mints the etags
  // list-parts/complete read back. The mock exercises the frontend path; it does not
  // emulate S3 part validation.)
  {
    method: 'POST',
    pattern: '/artifacts/blobs/multipart/init',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      const blobKey = typeof b.blobKey === 'string' ? b.blobKey : ''
      const sha = blobKey.startsWith('blobs/') ? blobKey.slice(6) : blobKey
      if (!/^[a-f0-9]{64}$/.test(sha)) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'blobKey must be 64 lowercase hex chars', { param: 'blobKey' })
        return
      }
      const proposed = Number(b.partSize)
      const partSize = Number.isFinite(proposed) && proposed > 0 ? proposed : 64 * 1024 * 1024
      const key = `blobs/${sha}`
      // Same write-once dedup as single-shot init (audit A1). No
      // requiredHeaders here — the multipart condition hangs on complete,
      // not init (the backend's multipart init doesn't return the field).
      if (ctx.db.blobs.has(sha)) {
        ok(ctx, 200, { uploadId: null, key, partSize, exists: true })
        return
      }
      const uploadId = `mock-${Math.random().toString(36).slice(2, 12)}`
      ctx.db.mpuUploads.set(uploadId, {
        uploadId,
        key,
        partSize,
        sizeBytes: Number(b.sizeBytes ?? 0),
        orgId: org.orgId,
        createdAt: isoNow(ctx.db.now),
      })
      ok(ctx, 200, { uploadId, key, partSize })
    },
  },
  {
    method: 'POST',
    pattern: '/artifacts/blobs/multipart/sign-parts',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      const uploadId = String(b.uploadId ?? '')
      const up = ctx.db.mpuUploads.get(uploadId)
      if (!up || up.key !== String(b.key ?? '')) {
        return void notFoundInOrg(ctx, 'artifact-storage.UPLOAD_NOT_FOUND', 'Multipart upload')
      }
      const partNumbers = Array.isArray(b.partNumbers) ? b.partNumbers : []
      const urls = partNumbers.map((n) => ({ partNumber: Number(n), url: `/__mock/blob-part/${uploadId}/${Number(n)}` }))
      ok(ctx, 200, { urls })
    },
  },
  {
    method: 'POST',
    pattern: '/artifacts/blobs/multipart/list-parts',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      const uploadId = String(b.uploadId ?? '')
      const up = ctx.db.mpuUploads.get(uploadId)
      if (!up || up.key !== String(b.key ?? '')) {
        return void notFoundInOrg(ctx, 'artifact-storage.UPLOAD_NOT_FOUND', 'Multipart upload')
      }
      const parts = [...ctx.db.mpuParts.entries()]
        .filter(([k]) => k.startsWith(`${uploadId}:`))
        .map(([, v]) => v)
        .sort((a, c) => a.partNumber - c.partNumber)
      ok(ctx, 200, { parts })
    },
  },
  {
    method: 'POST',
    pattern: '/artifacts/blobs/multipart/complete',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      const uploadId = String(b.uploadId ?? '')
      const up = ctx.db.mpuUploads.get(uploadId)
      if (!up || up.key !== String(b.key ?? '')) {
        return void notFoundInOrg(ctx, 'artifact-storage.UPLOAD_NOT_FOUND', 'Multipart upload')
      }
      const sha = up.key.startsWith('blobs/') ? up.key.slice(6) : up.key
      let partBytes = 0
      for (const [k, v] of ctx.db.mpuParts) if (k.startsWith(`${uploadId}:`)) partBytes += v.size
      const size = Number(b.size ?? 0) || partBytes
      const existing = ctx.db.blobs.get(sha)
      if (existing) existing.refcount += 1
      else ctx.db.blobs.set(sha, { sha256: sha, orgId: org.orgId, sizeBytes: size, refcount: 1, createdAt: isoNow(ctx.db.now) })
      ctx.db.mpuUploads.delete(uploadId)
      for (const k of ctx.db.mpuParts.keys()) if (k.startsWith(`${uploadId}:`)) ctx.db.mpuParts.delete(k)
      ok(ctx, 200, { blob: { sha256: sha, size, originalPath: b.originalPath ?? null } })
    },
  },
  {
    method: 'POST',
    pattern: '/artifacts/blobs/multipart/abort',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      const uploadId = String(b.uploadId ?? '')
      ctx.db.mpuUploads.delete(uploadId)
      for (const k of ctx.db.mpuParts.keys()) if (k.startsWith(`${uploadId}:`)) ctx.db.mpuParts.delete(k)
      ok(ctx, 200, { aborted: true })
    },
  },
  {
    method: 'GET',
    pattern: '/artifacts/manifests/:modelId/:versionId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const version = ctx.db.versions.find((v) => v.id === ctx.params.versionId && v.modelId === ctx.params.modelId && v.orgId === org.orgId)
      if (!version) return void notFoundInOrg(ctx, 'artifact-storage.MANIFEST_NOT_FOUND', 'Manifest')
      ok(ctx, 200, { manifest: fakeManifest(version) })
    },
  },
  {
    method: 'DELETE',
    pattern: '/artifacts/manifests/:modelId/:versionId',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      ok(ctx, 200, { deleted: true })
    },
  },
]
