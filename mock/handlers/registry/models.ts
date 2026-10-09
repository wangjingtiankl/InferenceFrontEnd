// Models + versions — model registry CRUD. Split from handlers/registry.ts (#37);
// shapes mirror F:/InferenceAndTrain modules (ok() envelope = {success:true,data}).

import { fail, ok, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import type { ModelRow, ModelVersionRow } from '../../rows'
import { bodyObject, clampLimit, detectFromName, orgModel, orgVersion, requireFields, resolveOrg } from '../util'

export const registryModelRoutes: Route[] = [
  // ── Models ──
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
      // total = full org-scoped count, independent of limit (§backend additive contract).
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
      const model = orgModel(ctx, org.orgId, ctx.params.modelId!)
      if (!model) return
      ok(ctx, 200, { model })
    },
  },
  {
    method: 'DELETE',
    pattern: '/models/:modelId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const model = orgModel(ctx, org.orgId, ctx.params.modelId!)
      if (!model) return
      model.lifecycleState = 'deleted'
      model.updatedAt = isoNow(ctx.db.now)
      ok(ctx, 200, { deleted: true })
    },
  },

  // ── Versions ──
  {
    // NOTE: the real backend has no list-versions route; the console calls it, so
    // the mock fills the gap (frontend-only surface).
    method: 'GET',
    pattern: '/models/:modelId/versions',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      if (!orgModel(ctx, org.orgId, ctx.params.modelId!)) return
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
      // Two accepted bodies (frontend-contract §7.1 — the console sends the
      // first: it cannot mint a manifestUri before the version id exists, the
      // real backend assembles the manifest server-side from the uploaded blob
      // list):
      //   { blobs: [{sha256, size, originalPath}] } — manifest assembled here
      //   { manifestUri } — explicit pre-staged manifest (hub/ops path)
      const rawBlobs = Array.isArray(b.blobs) ? (b.blobs as unknown[]) : null
      const explicitUri = typeof b.manifestUri === 'string' && b.manifestUri ? b.manifestUri : null
      if ((!rawBlobs || rawBlobs.length === 0) && !explicitUri) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'Provide blobs:[{sha256,size,originalPath}] or an explicit manifestUri')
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
          // Mirror backend semantics: the manifest is assembled from storage —
          // an unknown blob means the upload flow's PUT/complete leg never ran.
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
      // ADR-0045 adapter path (mirrors backend T1): fine_tune versions are BYO
      // LoRA adapters — they require an available, detected parent of THIS
      // model and inherit its detectionResult verbatim (adapter manifests hold
      // only safetensors, detection cannot run on them). The manifest/upload
      // machinery itself stays — operator-only on the real backend.
      let detection = detectFromName(model.name)
      const parentVersionId = typeof b.parentVersionId === 'string' ? b.parentVersionId : null
      if (b.lineageType === 'fine_tune') {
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
      }
      // Detection runs synchronously (composition with detectionDeps): version is
      // born `available` with detectionResult filled, per the real module.
      const version: ModelVersionRow = {
        id: newId('ver'),
        orgId: org.orgId,
        modelId: model.id,
        versionNumber,
        tag: typeof b.tag === 'string' ? b.tag : null,
        lifecycleState: 'available',
        visibility: 'private',
        manifestUri: explicitUri ?? `models/${org.orgId}/${model.id}/${versionNumber}/manifest.json`,
        detectionResult: detection,
        lineageType: b.lineageType === 'fine_tune' ? 'fine_tune' : 'upload',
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
  {
    method: 'PATCH',
    pattern: '/models/:modelId/versions/:versionId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const version = orgVersion(ctx, org.orgId, ctx.params.modelId, ctx.params.versionId!)
      if (!version) return
      const b = bodyObject(ctx)
      if (b.action === 'deprecate') {
        if (version.lifecycleState !== 'available') {
          fail(ctx, 409, 'model-registry.INVALID_STATE_TRANSITION', `deprecate requires available (current: ${version.lifecycleState})`)
          return
        }
        version.lifecycleState = 'deprecated'
      }
      if (typeof b.tag !== 'undefined') version.tag = b.tag === null ? null : String(b.tag)
      if (typeof b.lifecycleState === 'string') {
        const legal: ModelVersionRow['lifecycleState'][] = ['validating', 'available', 'failed', 'deprecated', 'deleted']
        const next = b.lifecycleState as ModelVersionRow['lifecycleState']
        if (!legal.includes(next)) {
          fail(ctx, 409, 'model-registry.INVALID_STATE_TRANSITION', `Illegal lifecycle transition → ${next}`)
          return
        }
        version.lifecycleState = next
      }
      version.updatedAt = isoNow(ctx.db.now)
      ok(ctx, 200, { version })
    },
  },
  {
    method: 'DELETE',
    pattern: '/models/:modelId/versions/:versionId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const version = orgVersion(ctx, org.orgId, ctx.params.modelId, ctx.params.versionId!)
      if (!version) return
      version.lifecycleState = 'deleted'
      version.updatedAt = isoNow(ctx.db.now)
      ok(ctx, 200, { deleted: true })
    },
  },
]
