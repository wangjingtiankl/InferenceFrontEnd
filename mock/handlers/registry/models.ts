
import { fail, ok, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import type { ModelRow, ModelVersionRow } from '../../rows'
import { bodyObject, clampLimit, detectFromName, notFoundInOrg, orgModel, orgVersion, requireFields, resolveOrg } from '../util'

export const registryModelRoutes: Route[] = [
  {
    method: 'GET',
    pattern: '/models',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const limit = clampLimit(ctx.query.get('limit'))
      const rows = ctx.db.models
        .filter((m) => m.orgId === org.orgId && m.lifecycleState !== 'deleted')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      ok(ctx, 200, { models: rows.slice(0, limit), total: rows.length })
    },
  },
  {
    method: 'POST',
    pattern: '/models',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['name'])) return
      const name = String(b.name).slice(0, 200)
      const now = isoNow(ctx.db.now)
      const model: ModelRow = {
        id: newId('mdl'),
        orgId: org.orgId,
        name,
        description: typeof b.description === 'string' ? b.description : null,
        defaultVersionId: null,
        lifecycleState: 'active',
        createdAt: now,
        updatedAt: now,
      }
      ctx.db.models.push(model)
      ok(ctx, 200, { model })
    },
  },
  {
    method: 'GET',
    pattern: '/models/:modelId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const model = ctx.db.models.find((m) => m.id === ctx.params.modelId && m.orgId === org.orgId)
      if (!model) {
        notFoundInOrg(ctx, 'model-registry.MODEL_NOT_FOUND', 'Model')
        return
      }
      ok(ctx, 200, { model })
    },
  },
  {
    method: 'DELETE',
    pattern: '/models/:modelId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const model = ctx.db.models.find((m) => m.id === ctx.params.modelId && m.orgId === org.orgId)
      if (!model) {
        notFoundInOrg(ctx, 'model-registry.MODEL_NOT_FOUND', 'Model')
        return
      }
      model.lifecycleState = 'deleted'
      model.updatedAt = isoNow(ctx.db.now)
      ok(ctx, 200, { deleted: true })
    },
  },
  {
    method: 'GET',
    pattern: '/models/:modelId/versions',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const known = ctx.db.models.some((m) => m.id === ctx.params.modelId && m.orgId === org.orgId)
      if (!known) {
        notFoundInOrg(ctx, 'model-registry.MODEL_NOT_FOUND', 'Model')
        return
      }
      const versions = ctx.db.versions
        .filter((v) => v.modelId === ctx.params.modelId && v.orgId === org.orgId && v.lifecycleState !== 'deleted')
        .sort((a, b) => b.versionNumber - a.versionNumber)
      ok(ctx, 200, { versions })
    },
  },
  {
    method: 'POST',
    pattern: '/models/:modelId/versions',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const model = orgModel(ctx, org.orgId, ctx.params.modelId!)
      if (!model) return
      const b = bodyObject(ctx)
      const rawBlobs = Array.isArray(b.blobs) ? (b.blobs as unknown[]) : null
      if (!rawBlobs || rawBlobs.length === 0) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'blobs:[{sha256,size,originalPath}] is required — a manifestUri-only body is refused (ADR-0558)')
        return
      }
      if (b.lineageType !== 'fine_tune') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'lineageType must be "fine_tune" — the only legal value (ADR-0558)')
        return
      }
      const blobRows: Array<{ sha256: string; size: number; originalPath: string }> = []
      if (rawBlobs) {
        for (const raw of rawBlobs) {
          const row = (raw ?? {}) as Record<string, unknown>
          const sha = typeof row.sha256 === 'string' ? row.sha256 : ''
          if (!/^[a-f0-9]{64}$/.test(sha)) {
            fail(ctx, 400, 'core.INVALID_ARGUMENT', 'blobs[].sha256 must be 64 lowercase hex chars', { param: 'blobs' })
            return
          }
          const stored = ctx.db.blobs.get(sha)
          if (!stored) {
            fail(ctx, 404, 'artifact-storage.BLOB_NOT_FOUND', `Blob ${sha} not PUT yet — complete the upload before creating the version`)
            return
          }
          blobRows.push({
            sha256: sha,
            size: Number(row.size) || stored.sizeBytes,
            originalPath: typeof row.originalPath === 'string' ? row.originalPath : '',
          })
        }
      }
      const siblings = ctx.db.versions.filter((v) => v.modelId === model.id)
      const versionNumber = siblings.reduce((max, v) => Math.max(max, v.versionNumber), 0) + 1
      const now = isoNow(ctx.db.now)
      let detection = detectFromName(model.name)
      const parentVersionId = typeof b.parentVersionId === 'string' ? b.parentVersionId : null
      if (!parentVersionId) {
        fail(ctx, 422, 'model-registry.INVALID_BASE_VERSION', 'fine_tune versions require parentVersionId')
        return
      }
      const parent = ctx.db.versions.find((v) => v.id === parentVersionId && v.modelId === model.id && v.orgId === org.orgId)
      if (!parent || parent.lifecycleState !== 'available' || parent.detectionResult == null) {
        fail(ctx, 422, 'model-registry.INVALID_BASE_VERSION', 'parentVersionId must resolve to an available, detected version of this model')
        return
      }
      detection = parent.detectionResult
      const version: ModelVersionRow = {
        id: newId('ver'),
        orgId: org.orgId,
        modelId: model.id,
        versionNumber,
        tag: typeof b.tag === 'string' ? b.tag : null,
        lifecycleState: 'available',
        visibility: 'private',
        manifestUri: `models/${org.orgId}/${model.id}/${versionNumber}/manifest.json`,
        detectionResult: detection,
        detectedAt: parent.detectedAt ?? null,
        lineageType: 'fine_tune',
        parentModelId: typeof b.parentModelId === 'string' ? b.parentModelId : null,
        parentVersionId,
        sourceJobId: typeof b.sourceJobId === 'string' ? b.sourceJobId : null,
        createdAt: now,
        updatedAt: now,
      }
      ctx.db.versions.push(version)
      if (!model.defaultVersionId) model.defaultVersionId = version.id
      ok(ctx, 200, { version })
    },
  },
  {
    method: 'GET',
    pattern: '/models/:modelId/versions/:versionId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const version = orgVersion(ctx, org.orgId, ctx.params.modelId, ctx.params.versionId!)
      if (!version) return
      ok(ctx, 200, { version })
    },
  },
]
