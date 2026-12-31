
import { fail, ok, type Route } from '../../router'
import { isoNow } from '../../db'
import { bodyObject, fakeManifest, notFoundInOrg, resolveOrg } from '../util'

export const registryArtifactRoutes: Route[] = [
  {
    method: 'POST',
    pattern: '/artifacts/blobs/init-upload',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      const blobKey = typeof b.blobKey === 'string' ? b.blobKey : ''
      if (!/^[a-f0-9]{64}$/.test(blobKey)) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'blobKey must be 64 lowercase hex chars', { param: 'blobKey' })
        return
      }
      if (ctx.db.blobs.has(blobKey)) {
        ok(ctx, 200, { uploadUrl: null, uploadId: null, requiredHeaders: {}, blobKey: `blobs/${blobKey}`, exists: true })
        return
      }
      const uploadId = crypto.randomUUID()
      ok(ctx, 200, { uploadUrl: `/__mock/blob/${blobKey}`, uploadId, requiredHeaders: {}, blobKey: `uploads/${org.orgId}/${blobKey}/${uploadId}`, exists: false })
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
      if (typeof b.uploadId !== 'string' || !b.uploadId) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'uploadId is required', { param: 'uploadId' })
        return
      }
      const existing = ctx.db.blobs.get(sha256)
      if (!existing) {
        fail(ctx, 404, 'artifact-storage.BLOB_NOT_FOUND', 'PUT the blob before complete (dedup by sha256)')
        return
      }
      existing.refcount += 1
      ok(ctx, 200, { blob: { sha256, size: b.size ?? existing.sizeBytes, originalPath: b.originalPath ?? null } })
    },
  },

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
      if (ctx.db.blobs.has(sha)) {
        ok(ctx, 200, { uploadId: null, key: `blobs/${sha}`, partSize, exists: true })
        return
      }
      const uploadId = `mock-${Math.random().toString(36).slice(2, 12)}`
      const key = `uploads/${org.orgId}/${sha}/${crypto.randomUUID()}`
      ctx.db.mpuUploads.set(uploadId, {
        uploadId,
        key,
        partSize,
        sizeBytes: Number(b.sizeBytes ?? 0),
        orgId: org.orgId,
        createdAt: isoNow(ctx.db.now),
      })
      ok(ctx, 200, { uploadId, key, partSize, exists: false })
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
      const sha = up.key.startsWith('blobs/') ? up.key.slice(6) : (up.key.split('/')[2] ?? up.key)
      let partBytes = 0
      for (const [k, v] of ctx.db.mpuParts) if (k.startsWith(`${uploadId}:`)) partBytes += v.size
      const size = Number(b.size ?? 0) || partBytes
      const existing = ctx.db.blobs.get(sha)
      if (existing) existing.refcount += 1
      else ctx.db.blobs.set(sha, { sha256: sha, orgId: org.orgId, sizeBytes: size, refcount: 1, createdAt: isoNow(ctx.db.now) })
      const partTexts = [...ctx.db.mpuPartTexts.entries()]
        .filter(([k]) => k.startsWith(`${uploadId}:`))
        .sort(([a], [b]) => Number(a.split(':').pop()) - Number(b.split(':').pop()))
        .map(([, v]) => v)
      if (partTexts.length > 0) ctx.db.blobContents.set(sha, partTexts.join(''))
      ctx.db.mpuUploads.delete(uploadId)
      for (const k of ctx.db.mpuParts.keys()) if (k.startsWith(`${uploadId}:`)) ctx.db.mpuParts.delete(k)
      for (const k of ctx.db.mpuPartTexts.keys()) if (k.startsWith(`${uploadId}:`)) ctx.db.mpuPartTexts.delete(k)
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
      for (const k of ctx.db.mpuPartTexts.keys()) if (k.startsWith(`${uploadId}:`)) ctx.db.mpuPartTexts.delete(k)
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
    method: 'GET',
    pattern: '/artifacts/manifests/:modelId/:versionId/files',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const version = ctx.db.versions.find((v) => v.id === ctx.params.versionId && v.modelId === ctx.params.modelId && v.orgId === org.orgId)
      if (!version) return void notFoundInOrg(ctx, 'artifact-storage.MANIFEST_NOT_FOUND', 'Manifest')
      const blobs = (fakeManifest(version).blobs ?? []) as Array<{ sha256: string; size: number; originalPath: string | null }>
      for (const b of blobs) {
        if (!ctx.db.blobs.has(b.sha256)) ctx.db.blobs.set(b.sha256, { sha256: b.sha256, orgId: org.orgId, sizeBytes: b.size, refcount: 1, createdAt: isoNow(ctx.db.now) })
      }
      ok(ctx, 200, {
        files: blobs.map((b) => ({
          originalPath: b.originalPath ?? `${b.sha256.slice(0, 8)}.bin`,
          sha256: b.sha256,
          size: ctx.db.blobs.get(b.sha256)?.sizeBytes ?? b.size,
          url: `/__mock/blob/${b.sha256}`,
        })),
        expiresInSec: 3600,
        expiresAt: isoNow(() => ctx.db.now() + 3600_000),
      })
    },
  },
]
