// Models + versions — model registry CRUD. Split from handlers/registry.ts (#37);
// shapes mirror F:/InferenceAndTrain modules (ok() envelope = {success:true,data}).

import { fail, ok, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import type { ModelRow, ModelVersionRow } from '../../rows'
import { bodyObject, clampLimit, detectFromName, notFoundInOrg, orgModel, orgVersion, requireFields, resolveOrg } from '../util'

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
      // gh #79 — parity with the backend: getModel() does NOT filter
      // lifecycleState, so a soft-deleted model still answers by id (only the
      // list drops it). orgModel() hides deleted rows — right for the writes
      // that must not target them, wrong for this read.
      const model = ctx.db.models.find((m) => m.id === ctx.params.modelId && m.orgId === org.orgId)
      if (!model) {
        notFoundInOrg(ctx, 'model-registry.MODEL_NOT_FOUND', 'Model')
        return
      }
      ok(ctx, 200, { model })
    },
  },
  {
    // gh #79 — soft delete. The row flips to `deleted` and drops out of the
    // list and every picker; nothing is destroyed, and deployments that already
    // reference a version keep serving (the backend only touches the model row).
    // Idempotent like the backend: its UPDATE carries no state predicate, so a
    // second delete of the same row re-answers {deleted:true}.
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
  // ── Versions ──
  {
    // NOTE: the real backend has no list-versions route; the console calls it, so
    // the mock fills the gap (frontend-only surface).
    method: 'GET',
    pattern: '/models/:modelId/versions',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      // gh #79 — same parity reason as the detail read above: listVersions()
      // gates on getModel(), which never filters lifecycleState, so the
      // versions of a soft-deleted model still answer. The POST below keeps
      // orgModel(): the console can only create a version under a model it can
      // still see, and a write that resurrects a deleted row should not look
      // legal in dev.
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
      // ADR-0051: the ONLY version shape a session may register is a LoRA
      // adapter — { blobs, lineageType:'fine_tune', parentVersionId } — with the
      // manifest assembled server-side. A weight body (a manifestUri-only body,
      // or lineageType upload/absent) is a schema 400 for EVERY session: the
      // backend retired the operator escape hatch together with the shape it
      // gated, so there is no second legal body to accept here.
      const rawBlobs = Array.isArray(b.blobs) ? (b.blobs as unknown[]) : null
      if (!rawBlobs || rawBlobs.length === 0) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'blobs:[{sha256,size,originalPath}] is required — a manifestUri-only body is refused (ADR-0051)')
        return
      }
      if (b.lineageType !== 'fine_tune') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'lineageType must be "fine_tune" — the only legal value (ADR-0051)')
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
      // An adapter version inherits its base's detection verbatim (detection
      // cannot run on an adapter manifest) — the backend's ADR-0045 rule.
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
        manifestUri: `models/${org.orgId}/${model.id}/${versionNumber}/manifest.json`,
        detectionResult: detection,
        // The inherited fact keeps the BASE's date (the backend's rule: a copy never
        // stamps the copy time).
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
