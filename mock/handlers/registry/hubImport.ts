// Hub import (ADR-0026) — ModelScope source import + version pinning.
// Split from handlers/registry.ts (#37).

import { fail, ok, sleep, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import type { ModelRow, ModelVersionRow } from '../../rows'
import { bodyObject, detectFromName, notFoundInOrg, requireFields, resolveOrg } from '../util'

export const registryHubImportRoutes: Route[] = [
  // ── Hub import (ADR-0026) ──
  {
    method: 'POST',
    pattern: '/hub-import/models',
    handler: async (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['source'])) return
      // Accept a full ModelScope URL or a bare `{ns}/{name}` repo id (service.parseHubSource).
      const raw = String(b.source)
      const urlMatch = /modelscope\.cn\/models\/([^?#]+)/.exec(raw)
      const repoId = (urlMatch ? urlMatch[1] : raw).replace(/^\/+|\/+$/g, '')
      if (!/^[^/]+\/[^/]+$/.test(repoId)) {
        fail(ctx, 400, 'hub-import.HUB_INVALID_SOURCE', 'hub source must be a `{ns}/{name}` repo id or a hub URL')
        return
      }
      const started = ctx.db.now()
      // Real import lists the repo + hash-verifies metadata files (~30s); a fixed
      // delay exercises the UI's pending states deterministically.
      await sleep(1200)
      const name = typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 200) : repoId.split('/')[1]!
      const now = isoNow(ctx.db.now)
      const model: ModelRow = {
        id: newId('mdl'),
        orgId: org.orgId,
        name,
        description: `Imported from ModelScope ${repoId}`,
        defaultVersionId: null,
        lifecycleState: 'active',
        createdAt: now,
        updatedAt: now,
      }
      ctx.db.models.push(model)
      const stagedFiles = 3
      const hubFiles = 7
      const version: ModelVersionRow = {
        id: newId('ver'),
        orgId: org.orgId,
        modelId: model.id,
        versionNumber: 1,
        tag: typeof b.tag === 'string' ? b.tag : null,
        lifecycleState: 'available',
        visibility: 'private',
        manifestUri: `models/${org.orgId}/${model.id}/1/manifest.json`,
        detectionResult: detectFromName(name),
        lineageType: 'upload',
        source: 'hub',
        hubRef: `${repoId}@master`,
        stagedAt: null, // weights stay hub-referenced until POST …/pin
        createdAt: now,
        updatedAt: now,
      }
      ctx.db.versions.push(version)
      model.defaultVersionId = version.id
      ok(ctx, 200, {
        model,
        version,
        detection: version.detectionResult,
        hubRef: version.hubRef,
        stagedFiles,
        hubFiles,
        stagedBytes: 1_572_864,
        hubBytes: 2_212_251_648,
        durationMs: ctx.db.now() - started,
      })
    },
  },
  {
    method: 'POST',
    pattern: '/hub-import/versions/:versionId/pin',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const version = ctx.db.versions.find((v) => v.id === ctx.params.versionId && v.orgId === org.orgId && v.lifecycleState !== 'deleted')
      if (!version) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
      if (version.source !== 'hub') {
        fail(ctx, 409, 'hub-import.HUB_PIN_NOT_APPLICABLE', 'Only hub-sourced versions can be pinned — upload-sourced weights are already in object storage')
        return
      }
      const started = ctx.db.now()
      if (version.stagedAt) {
        ok(ctx, 200, { alreadyPinned: true, newlyStaged: { files: 0, bytes: 0 }, version, durationMs: ctx.db.now() - started })
        return
      }
      const now = isoNow(ctx.db.now)
      version.stagedAt = now
      version.updatedAt = now
      ok(ctx, 200, { alreadyPinned: false, newlyStaged: { files: 2, bytes: 988_000_000 }, version, durationMs: ctx.db.now() - started })
    },
  },
]
