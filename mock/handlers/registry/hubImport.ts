// Hub import (ADR-0026) — ModelScope source import (ADR-0051: weights stay
// hub-referenced, no pin step — the mock mirrors the backend's single route).
// Split from handlers/registry.ts (#37).

import { fail, ok, sleep, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import type { ModelRow, ModelVersionRow } from '../../rows'
import { bodyObject, detectFromName, requireFields, resolveOrg } from '../util'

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
      const repoId = (urlMatch?.[1] ?? raw).replace(/^\/+|\/+$/g, '')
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
        detectedAt: now,
        lineageType: 'upload',
        source: 'hub',
        hubRef: `${repoId}@master`,
        stagedAt: null, // ADR-0051: weights stay hub-referenced, never staged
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
]
