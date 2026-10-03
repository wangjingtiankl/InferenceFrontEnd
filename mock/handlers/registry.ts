// Model registry, artifact storage, sizing, GPU sourcing, deployments, quantization,
// plus read-only pool/queue/dispatch ops. Shapes mirror F:/InferenceAndTrain modules
// (ok() envelope = {success:true,data}); a few frontend-only gaps are filled and noted.

import { fail, ok, json, sleep, type Ctx, type Route } from '../router'
import { newId, isoNow, GPU_CATALOG, type DeploymentRow, type ModelRow, type ModelVersionRow } from '../db'
import { setDeploymentState } from '../machines'
import { bodyObject, detectFromName, hashInt, notFoundInOrg, planFromDetection, requireFields, resolveOrg } from './util'

function orgModel(ctx: Ctx, orgId: string, modelId: string): ModelRow | null {
  const m = ctx.db.models.find((x) => x.id === modelId && x.orgId === orgId && x.lifecycleState !== 'deleted')
  if (!m) notFoundInOrg(ctx, 'model-registry.MODEL_NOT_FOUND', 'Model')
  return m ?? null
}

function orgVersion(ctx: Ctx, orgId: string, modelId: string | undefined, versionId: string): ModelVersionRow | null {
  const v = ctx.db.versions.find((x) => x.id === versionId && x.orgId === orgId && (modelId ? x.modelId === modelId : true) && x.lifecycleState !== 'deleted')
  if (!v) notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
  return v ?? null
}

function fakeManifest(version: ModelVersionRow): Record<string, unknown> {
  return {
    orgId: version.orgId,
    modelId: version.modelId,
    versionId: version.id,
    blobs: [{ sha256: 'a'.repeat(64), size: 988_000_000, originalPath: `${version.tag ?? 'weights'}.safetensors` }],
    manifestUri: version.manifestUri,
    createdAt: version.createdAt,
  }
}

// Serverless four-field user view (gpu-sizing serverlessEstimateSchema /
// frontend-contract §7.2) — the mock's throughput heuristic over the tenant
// catalog band price. parameterCount is in billions (detectFromName convention).
function serverlessEstimate(
  detection: { parameterCount?: number } | undefined,
  slo: { ttftSensitive?: boolean } | undefined,
): { estimatedTps: number; ttftTier: 'standard' | 'low-latency'; tokenPriceCnyPerMTokens: number; status: 'ready' | 'queuing' | 'needs_attention' | 'undeployable'; warnings: string[] } {
  const paramsB = Math.max(0.5, detection?.parameterCount ?? 7)
  return {
    estimatedTps: Math.max(5, Math.round(800 / paramsB)),
    ttftTier: slo?.ttftSensitive ? 'low-latency' : 'standard',
    tokenPriceCnyPerMTokens: Number((1.5 * 1.3).toFixed(2)), // /catalog 150 cents/M × 1.3 redundancy
    status: 'ready',
    warnings: [],
  }
}

export const registryRoutes: Route[] = [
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
        detectionResult: detectFromName(model.name),
        lineageType: b.lineageType === 'fine_tune' || b.lineageType === 'quantize' ? b.lineageType : 'upload',
        parentModelId: typeof b.parentModelId === 'string' ? b.parentModelId : null,
        parentVersionId: typeof b.parentVersionId === 'string' ? b.parentVersionId : null,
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
      // uploadUrl is same-origin relative; the mock middleware accepts the PUT at
      // /__mock/blob/:sha (the real dev S3 mock hands out an unreachable fake-AWS URL).
      ok(ctx, 200, { uploadUrl: `/__mock/blob/${blobKey}`, blobKey: `blobs/${blobKey}` })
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
      const uploadId = `mock-${Math.random().toString(36).slice(2, 12)}`
      const key = `blobs/${sha}`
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
      for (const k of [...ctx.db.mpuParts.keys()]) if (k.startsWith(`${uploadId}:`)) ctx.db.mpuParts.delete(k)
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
      for (const k of [...ctx.db.mpuParts.keys()]) if (k.startsWith(`${uploadId}:`)) ctx.db.mpuParts.delete(k)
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

  // ── Sizing ──
  {
    method: 'POST',
    pattern: '/sizing/plan',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      const b = bodyObject(ctx)
      // Real backend wire (gpu-sizing sizingRequestSchema): {detection,
      // gpuCatalog, overrides?} — both required; overrides/slo are optional.
      const detection = b.detection
      const gpuCatalog = b.gpuCatalog
      if (!detection || typeof detection !== 'object' || !gpuCatalog || typeof gpuCatalog !== 'object') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'Body must be {detection, gpuCatalog, overrides?}')
        return
      }
      const { plan } = planFromDetection(detection as never)
      // Backend wraps {plan}; resources/sizing digs it out after the standard
      // envelope peel — wire shape matches.
      ok(ctx, 200, { plan })
    },
  },
  {
    method: 'POST',
    pattern: '/sizing/validate-override',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      // Same wire as /sizing/plan: {detection, gpuCatalog, overrides:{gpuType,gpuCount}}.
      const b = bodyObject(ctx)
      const detection = b.detection as { minVramMb?: number } | undefined
      if (!detection || typeof detection !== 'object' || !b.gpuCatalog || typeof b.gpuCatalog !== 'object') {
        return void fail(ctx, 400, 'core.INVALID_ARGUMENT', 'Provide detection and gpuCatalog')
      }
      const overrides = (b.overrides ?? {}) as Record<string, unknown>
      const gpuType = String(overrides.gpuType ?? '')
      const gpuCount = Number(overrides.gpuCount ?? 1)
      const gpu = GPU_CATALOG.find((g) => g.id === gpuType)
      if (!gpu) {
        ok(ctx, 200, { result: { valid: false, code: 'gpu-sizing.GPU_TYPE_UNKNOWN', suggestions: GPU_CATALOG.map((g) => g.id) } })
        return
      }
      const minVram = typeof detection.minVramMb === 'number' ? detection.minVramMb : 16384
      if (gpu.vramMb * gpuCount < minVram) {
        ok(ctx, 200, {
          result: {
            valid: false,
            code: 'gpu-sizing.INSUFFICIENT_VRAM',
            suggestions: GPU_CATALOG.filter((g) => g.vramMb * gpuCount >= minVram).map((g) => g.id),
          },
        })
        return
      }
      const { plan } = planFromDetection({ minVramMb: minVram } as never)
      ok(ctx, 200, { result: { valid: true, plan: { ...plan, gpuType, gpuCount } } })
    },
  },
  {
    // POST /sizing/quote — monthly metered estimate (ADR-0036): billed
    // card-hours × the deployment band's published rate. Cold start is measured
    // and reported, never charged; the wire carries no per-unit rate, no
    // platform fee and no plan label.
    method: 'POST',
    pattern: '/sizing/quote',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      const b = bodyObject(ctx)
      const volume = (b.volume ?? {}) as Record<string, unknown>
      const requestsPerMonth = Number(volume.requestsPerMonth ?? 0)
      const avgTokens = Number(volume.avgTokensPerRequest ?? (Number(volume.avgPromptTokensPerRequest ?? 0) + Number(volume.avgCompletionTokensPerRequest ?? 0)))
      const peakConcurrency = Math.max(1, Number(volume.peakConcurrency ?? 1))
      if (!(requestsPerMonth > 0) || !(avgTokens > 0)) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'volume.requestsPerMonth and tokens-per-request are required')
        return
      }
      const detection = (b.detection ?? {}) as { minVramMb?: number }
      const { plan } = planFromDetection({ minVramMb: detection.minVramMb ?? 16384 } as never)
      const gpu = GPU_CATALOG.find((g) => g.id === plan.gpuType) ?? GPU_CATALOG[0]!
      // Billed window (`ready` → release), evenly-spread approximation:
      // serving = requests × max(fp, 10 s floor) × gpuCount — close enough for
      // a mock figure. The cold start is counted separately and never charged.
      const fpSeconds = Math.max(1, (avgTokens / 800) * peakConcurrency)
      const billedGpuSeconds = Math.round(requestsPerMonth * Math.max(fpSeconds, 10) * plan.gpuCount)
      // Sparse traffic → every request is its own cycle (~540 s cold start
      // each); dense traffic → one warm cycle for the whole month.
      const coldStartGpuSeconds = Math.round((requestsPerMonth >= 1000 ? 1 : requestsPerMonth) * 540 * plan.gpuCount)
      const gpuUsageCny = Number((billedGpuSeconds * gpu.pricePerSecondCny).toFixed(2))
      const quote = {
        gpuUsageCnyPerMonth: gpuUsageCny,
        monthlyTotalCny: gpuUsageCny,
        billedGpuHoursPerMonth: Number((billedGpuSeconds / 3600).toFixed(2)),
        deployment: { gpuType: plan.gpuType, gpuCount: plan.gpuCount },
        breakdown: {
          billedGpuSecondsPerMonth: billedGpuSeconds,
          coldStartGpuSecondsPerMonth: coldStartGpuSeconds,
        },
        assumptions: ['evenly-spread requests; the ready → release window is billed and the cold start is not'],
        warnings: [],
      }
      ok(ctx, 200, { quote })
    },
  },

  // ── Serverless (ADR-0041) ──
  // The four-field user view (gpu-sizing serverlessEstimateSchema): errors
  // never cross the wire raw — the backend maps SaasKitErrors into a
  // {status, warnings} estimate (mapServerlessError), so the sold-out demo
  // trigger below answers 200 too. 1.3× redundancy over the /catalog band
  // price; ~800/paramB tokens/s single-stream (parameterCount is in billions).
  {
    method: 'POST',
    pattern: '/sizing/serverless-estimate',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      const detection = b.detection as { parameterCount?: number } | undefined
      if (!detection || typeof detection !== 'object') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'Body must be {detection, slo?}')
        return
      }
      ok(ctx, 200, { estimate: serverlessEstimate(detection, b.slo as { ttftSensitive?: boolean } | undefined) })
    },
  },
  {
    // POST /deployments/serverless — capacity-checked create. Sold out /
    // undeployable / unknown version all answer 200 with deploymentId:'pending'
    // and a mapped status ('queuing'|'needs_attention'|'undeployable'), exactly
    // like the backend's mapServerlessError fallback; a model named *soldout*
    // forces that branch so the wizard's pending state is demoable. Success
    // creates a real row (billingMode 'metered') so the wizard can poll it.
    method: 'POST',
    pattern: '/deployments/serverless',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['modelId', 'versionId'])) return
      const model = ctx.db.models.find((m) => m.id === b.modelId && m.orgId === org.orgId && m.lifecycleState !== 'deleted')
      const version = ctx.db.versions.find((v) => v.id === b.versionId && v.orgId === org.orgId && v.lifecycleState !== 'deleted')
      if (!model || !version || version.modelId !== model.id) {
        // mapped no-row response (backend catches the SaasKitError → 200 pending)
        ok(ctx, 200, {
          deploymentId: 'pending',
          estimatedTps: 1,
          ttftTier: 'standard',
          tokenPriceCnyPerMTokens: 0,
          status: 'needs_attention',
          warnings: [`Model version ${String(b.versionId)} not found in this org`],
        })
        return
      }
      if (/soldout/i.test(model.name)) {
        ok(ctx, 200, {
          deploymentId: 'pending',
          estimatedTps: 1,
          ttftTier: 'standard',
          tokenPriceCnyPerMTokens: 0,
          status: 'queuing',
          warnings: [`No capacity for any fitting GPU type right now (mock trigger: '${model.name}')`],
        })
        return
      }
      const detection = version.detectionResult ?? detectFromName(model.name)
      const { plan } = planFromDetection(detection)
      const nowIso = isoNow(ctx.db.now)
      const deployment: DeploymentRow = {
        id: newId('dep'),
        orgId: org.orgId,
        modelId: model.id,
        versionId: version.id,
        name: typeof b.name === 'string' && b.name.trim() ? String(b.name).slice(0, 200) : `serverless-${Date.now()}`,
        state: 'creating',
        gpuType: String(plan.gpuType),
        gpuCount: Number(plan.gpuCount) || 1,
        tensorParallelSize: 1,
        pipelineParallelSize: 1,
        runtimeConfig: { runtime: 'vllm', gpuMemoryUtilization: 0.9 },
        idleTimeoutSeconds: 300,
        endpointUrl: null,
        billingMode: 'metered',
        keepWarm: false,
        reservedUntil: null,
        events: [{ kind: 'deployments.deployment.created', cause: `model ${model.id} (${version.id})`, at: nowIso }],
        stateChangedAt: ctx.db.now(),
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      ctx.db.deployments.push(deployment)
      ok(ctx, 200, { deploymentId: deployment.id, ...serverlessEstimate(detection, b.slo as { ttftSensitive?: boolean } | undefined) })
    },
  },

  // ── GPU ──
  {
    method: 'GET',
    pattern: '/gpu/catalog',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      // Backend shape: { catalog: { specs, offerings, lastRefreshedAt } } — tenant
      // view carries {spec, preemptible} offerings only: no providerId, no
      // pricePerGpuHour, no pricing key (issue 11 item 3).
      // The envelope peel leaves {catalog}; resources/gpu.ts digs 'catalog' and
      // canonicalizes entries (vramMb from vramGb, pricePerSecondCny from the
      // offering's per-GPU-hour).
      const specs = ctx.db.gpuTypes.map((g) => ({
        id: g.id,
        name: g.id,
        vramGb: Math.round(g.vramMb / 1024),
      }))
      const offerings: Record<string, unknown> = {}
      for (const g of ctx.db.gpuTypes) {
        offerings[g.id] = [
          {
            spec: { id: g.id, name: g.id, vramGb: Math.round(g.vramMb / 1024) },
            preemptible: false,
          },
        ]
      }
      ok(ctx, 200, { catalog: { specs, offerings, lastRefreshedAt: isoNow(ctx.db.now) } })
    },
  },
  {
    method: 'GET',
    pattern: '/gpu/capacity/:gpuType',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      const gpu = ctx.db.gpuTypes.find((g) => g.id === ctx.params.gpuType)
      if (!gpu) return void fail(ctx, 404, 'gpu-sourcing.GPU_TYPE_UNKNOWN', `Unknown gpuType ${ctx.params.gpuType}`)
      const h = hashInt(gpu.id + new Date().toISOString().slice(0, 10))
      const total = 8 + (h % 16)
      const available = total - (h % 5)
      // Backend shape: { capacity: { gpuType, availableCount, estimatedWaitMs } } —
      // the three fields of capacityReportSchema; no rate or pool internals.
      ok(ctx, 200, {
        capacity: {
          gpuType: gpu.id,
          availableCount: available,
          estimatedWaitMs: available > 0 ? 0 : 30_000,
        },
      })
    },
  },
  // (gpu/nodes acquire/status/release are operator-only /admin routes — never
  // edge-proxied, not part of the tenant contract — so the mock serves no
  // tenant path for them.)

  // ── Deployments ──
  {
    method: 'GET',
    pattern: '/deployments',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const limit = clampLimit(ctx.query.get('limit') ?? '50')
      const rows = ctx.db.deployments
        .filter((d) => d.orgId === org.orgId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      ok(ctx, 200, { deployments: rows.slice(0, limit), total: rows.length })
    },
  },
  {
    // GET /deployments/metered-eligibility — ADR-0041 UI affordance: consoles
    // read this to hide the metered option instead of hitting the roster 403
    // at submit. The mock models the tenant view (false), same posture as the
    // /admin surfaces — the roster 403 itself is not simulated.
    method: 'GET',
    pattern: '/deployments/metered-eligibility',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      ok(ctx, 200, { meteredCreateAllowed: false })
    },
  },
  {
    method: 'POST',
    pattern: '/deployments',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['modelId', 'versionId', 'name'])) return
      const model = ctx.db.models.find((m) => m.id === b.modelId && m.orgId === org.orgId && m.lifecycleState !== 'deleted')
      if (!model) return void notFoundInOrg(ctx, 'model-registry.MODEL_NOT_FOUND', 'Model')
      const version = ctx.db.versions.find((v) => v.id === b.versionId && v.modelId === model.id && v.orgId === org.orgId)
      if (!version) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
      if (version.lifecycleState !== 'available') {
        fail(ctx, 409, 'model-registry.VERSION_NOT_AVAILABLE', `Version ${version.id} is ${version.lifecycleState}, not available`)
        return
      }
      const name = String(b.name).slice(0, 200)
      if (ctx.db.deployments.some((d) => d.orgId === org.orgId && d.name === name)) {
        fail(ctx, 409, 'deployment-lifecycle.DEPLOYMENT_NAME_TAKEN', `Deployment name "${name}" already taken in this org`)
        return
      }
      // Backend requires the full `plan`; the console wizard sends flattened
      // gpuType/gpuCount — accept both.
      const plan = b.plan && typeof b.plan === 'object' ? (b.plan as Record<string, unknown>) : b
      const gpuType = String(plan.gpuType ?? 'A100-80G')
      const gpu = ctx.db.gpuTypes.find((g) => g.id === gpuType)
      if (!gpu) {
        fail(ctx, 400, 'gpu-sizing.GPU_TYPE_UNKNOWN', `Unknown gpuType ${gpuType}`)
        return
      }
      const gpuCount = Math.max(1, Number(plan.gpuCount ?? 1) || 1)
      const nowIso = isoNow(ctx.db.now)
      const deployment: DeploymentRow = {
        id: newId('dep'),
        orgId: org.orgId,
        modelId: model.id,
        versionId: version.id,
        name,
        state: 'creating',
        gpuType,
        gpuCount,
        tensorParallelSize: Number(plan.tensorParallelSize ?? 1) || 1,
        pipelineParallelSize: Number(plan.pipelineParallelSize ?? 1) || 1,
        runtimeConfig: (plan.runtimeConfig as Record<string, unknown> | undefined) ?? { runtime: 'vllm', gpuMemoryUtilization: 0.9 },
        idleTimeoutSeconds: Number(b.idleTimeoutSeconds ?? 300) || 300,
        endpointUrl: null,
        // ADR-0041 billing surface — required on every wire row (backend
        // deploymentSchema): paygo creates land metered, unpinned, unreserved.
        billingMode: 'metered',
        keepWarm: false,
        reservedUntil: null,
        // `deployments.deployment.created` — emitted at row creation; cause
        // mirrors the real payload-derived `model <id> (<versionId>)`.
        events: [{ kind: 'deployments.deployment.created', cause: `model ${model.id} (${version.id})`, at: nowIso }],
        stateChangedAt: ctx.db.now(),
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      ctx.db.deployments.push(deployment)
      ok(ctx, 200, { deployment })
    },
  },
  // GET /catalog — ADR-0041 Track A curated shared-model list (public
  // projection: key/name/price/status only).
  {
    method: 'GET',
    pattern: '/catalog',
    handler: (ctx) => {
      ok(ctx, 200, {
        items: [
          { modelKey: 'qwen2.5-7b-instruct', displayName: 'Qwen2.5 7B Instruct', perMillionTokensCents: 150, status: 'warm' },
          { modelKey: 'qwen2.5-14b-instruct', displayName: 'Qwen2.5 14B Instruct', perMillionTokensCents: 280, status: 'warm' },
          { modelKey: 'llama-3.1-8b-instruct', displayName: 'Llama 3.1 8B Instruct', perMillionTokensCents: 150, status: 'provisioning' },
        ],
      })
    },
  },
  // POST /deployments/reserved — Track B prepaid dedicated endpoint:
  // duration tier debited up-front, row lands prepaid + keepWarm + window.
  {
    method: 'POST',
    pattern: '/deployments/reserved',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['modelId', 'versionId', 'name', 'duration', 'idempotencyKey'])) return
      const model = ctx.db.models.find((m) => m.id === b.modelId && m.orgId === org.orgId && m.lifecycleState !== 'deleted')
      if (!model) return void notFoundInOrg(ctx, 'model-registry.MODEL_NOT_FOUND', 'Model')
      const version = ctx.db.versions.find((v) => v.id === b.versionId && v.modelId === model.id && v.orgId === org.orgId)
      if (!version) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
      const tierSeconds = ({ day: 86_400, week: 604_800, month: 2_592_000, quarter: 7_776_000 } as Record<string, number>)[String(b.duration)]
      if (!tierSeconds) {
        fail(ctx, 400, 'deployment-lifecycle.VALIDATION', `Unknown duration ${String(b.duration)}`)
        return
      }
      const name = String(b.name).slice(0, 200)
      const existing = ctx.db.deployments.find((d) => d.orgId === org.orgId && d.name === name)
      if (existing?.billingMode === 'prepaid' && existing.reservedUntil) {
        ok(ctx, 200, { deployment: existing, paidCents: 0, reservedUntil: existing.reservedUntil, duration: b.duration })
        return
      }
      if (existing) {
        fail(ctx, 409, 'deployment-lifecycle.DEPLOYMENT_NAME_TAKEN', `Deployment name "${name}" already taken in this org`)
        return
      }
      const plan = b.plan && typeof b.plan === 'object' ? (b.plan as Record<string, unknown>) : b
      const gpuCount = Math.max(1, Number(plan.gpuCount ?? 1) || 1)
      // Mock tier price — plausible all-inclusive figure (~¥3.3/h-equivalent).
      const paidCents = Math.ceil(gpuCount * tierSeconds * 0.12)
      const nowIso = isoNow(ctx.db.now)
      const reservedUntil = new Date(Date.now() + tierSeconds * 1000).toISOString()
      const deployment: DeploymentRow = {
        id: newId('dep'),
        orgId: org.orgId,
        modelId: model.id,
        versionId: version.id,
        name,
        state: 'creating',
        gpuType: String(plan.gpuType ?? 'A100-80G'),
        gpuCount,
        tensorParallelSize: Number(plan.tensorParallelSize ?? 1) || 1,
        pipelineParallelSize: Number(plan.pipelineParallelSize ?? 1) || 1,
        runtimeConfig: (plan.runtimeConfig as Record<string, unknown> | undefined) ?? { runtime: 'vllm', gpuMemoryUtilization: 0.9 },
        idleTimeoutSeconds: 300,
        endpointUrl: null,
        billingMode: 'prepaid',
        keepWarm: true,
        reservedUntil,
        events: [{ kind: 'deployments.deployment.created', cause: `model ${model.id} (${version.id})`, at: nowIso }],
        stateChangedAt: ctx.db.now(),
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      ctx.db.deployments.push(deployment)
      ok(ctx, 200, { deployment, paidCents, reservedUntil, duration: b.duration })
    },
  },
  // POST /deployments/:deploymentId/renew — CAS on expectedReservedUntil;
  // a stale base answers 409 (already-renewed / refetch), never double-extends.
  {
    method: 'POST',
    pattern: '/deployments/:deploymentId/renew',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const d = ctx.db.deployments.find((x) => x.id === ctx.params.deploymentId && x.orgId === org.orgId)
      if (!d) return void notFoundInOrg(ctx, 'deployment-lifecycle.DEPLOYMENT_NOT_FOUND', 'Deployment')
      if (d.billingMode !== 'prepaid') {
        fail(ctx, 409, 'deployment-lifecycle.INVALID_STATE_TRANSITION', `Deployment ${d.id} is not a prepaid reserved endpoint`)
        return
      }
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['duration', 'expectedReservedUntil', 'idempotencyKey'])) return
      if (d.reservedUntil !== b.expectedReservedUntil) {
        fail(ctx, 409, 'deployment-lifecycle.RESERVATION_CONFLICT', 'Reservation window changed — refetch before renewing')
        return
      }
      const tierSeconds = ({ day: 86_400, week: 604_800, month: 2_592_000, quarter: 7_776_000 } as Record<string, number>)[String(b.duration)]!
      const base = Math.max(Date.now(), Date.parse(d.reservedUntil!))
      d.reservedUntil = new Date(base + tierSeconds * 1000).toISOString()
      d.updatedAt = isoNow(ctx.db.now)
      const paidCents = Math.ceil(d.gpuCount * tierSeconds * 0.12)
      ok(ctx, 200, { deployment: d, paidCents, reservedUntil: d.reservedUntil, duration: b.duration })
    },
  },
  {
    method: 'GET',
    pattern: '/deployments/:deploymentId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const d = ctx.db.deployments.find((x) => x.id === ctx.params.deploymentId && x.orgId === org.orgId)
      if (!d) return void notFoundInOrg(ctx, 'deployment-lifecycle.DEPLOYMENT_NOT_FOUND', 'Deployment')
      ok(ctx, 200, { deployment: d })
    },
  },
  // GET /deployments/:deploymentId/timeline — bring-up/failure record:
  // row state + persisted lifecycle events (outbox mirror on the row).
  {
    method: 'GET',
    pattern: '/deployments/:deploymentId/timeline',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const d = ctx.db.deployments.find((x) => x.id === ctx.params.deploymentId && x.orgId === org.orgId)
      if (!d) return void notFoundInOrg(ctx, 'deployment-lifecycle.DEPLOYMENT_NOT_FOUND', 'Deployment')
      ok(ctx, 200, {
        state: d.state,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
        failure: d.failure,
        events: d.events,
      })
    },
  },
  {
    method: 'PATCH',
    pattern: '/deployments/:deploymentId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const d = ctx.db.deployments.find((x) => x.id === ctx.params.deploymentId && x.orgId === org.orgId)
      if (!d) return void notFoundInOrg(ctx, 'deployment-lifecycle.DEPLOYMENT_NOT_FOUND', 'Deployment')
      const b = bodyObject(ctx)
      if (b.action === 'start') {
        d.endpointUrl = `https://mock-gateway.local/deployments/${d.id}`
        setDeploymentState(ctx.db, d, 'ready', ctx.db.now())
      } else if (b.action === 'fail') {
        d.endpointUrl = null
        d.failure = { code: 'deployment-lifecycle.RUNTIME_LOAD_FAILED', cause: 'Marked failed via console action' }
        setDeploymentState(ctx.db, d, 'failed', ctx.db.now())
      } else {
        if (typeof b.name === 'string' && b.name) {
          if (ctx.db.deployments.some((x) => x.orgId === org.orgId && x.name === b.name && x.id !== d.id)) {
            fail(ctx, 409, 'deployment-lifecycle.DEPLOYMENT_NAME_TAKEN', `Deployment name "${b.name}" already taken`)
            return
          }
          d.name = b.name.slice(0, 200)
        }
        if (typeof b.idleTimeoutSeconds === 'number') d.idleTimeoutSeconds = Math.max(30, b.idleTimeoutSeconds)
      }
      d.updatedAt = isoNow(ctx.db.now)
      ok(ctx, 200, { deployment: d })
    },
  },
  {
    method: 'DELETE',
    pattern: '/deployments/:deploymentId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const d = ctx.db.deployments.find((x) => x.id === ctx.params.deploymentId && x.orgId === org.orgId)
      if (!d) return void notFoundInOrg(ctx, 'deployment-lifecycle.DEPLOYMENT_NOT_FOUND', 'Deployment')
      // Contract §6.1: DELETE → failed (releases nodes); replacement must be created new.
      setDeploymentState(ctx.db, d, 'failed', ctx.db.now())
      d.endpointUrl = null
      // `deployments.deployment.deleted` — emitted after the failed transition
      // in the real service; appended after setDeploymentState for the same order.
      d.events.push({ kind: 'deployments.deployment.deleted', at: isoNow(ctx.db.now) })
      ok(ctx, 200, { deleted: true })
    },
  },

  // ── Quantization ──
  {
    method: 'GET',
    pattern: '/quantization/options/:versionId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const version = ctx.db.versions.find((v) => v.id === ctx.params.versionId && v.orgId === org.orgId)
      if (!version) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
      if (!version.detectionResult) {
        fail(ctx, 409, 'quantization.VERSION_NOT_DETECTED', 'Version has no detection result — upload with detection first')
        return
      }
      const minVram = version.detectionResult.minVramMb ?? 16384
      const weights = minVram * 0.82
      const overhead = minVram * 0.18 + 1536
      ok(ctx, 200, {
        options: [
          { method: 'awq', bits: 4, estimatedVramMb: Math.round(weights * 0.3 + overhead) },
          { method: 'gptq', bits: 4, estimatedVramMb: Math.round(weights * 0.3 + overhead) },
          { method: 'gguf', bits: 4, estimatedVramMb: Math.round(weights * 0.35 + overhead) },
          { method: 'bitsandbytes_4bit', bits: 4, estimatedVramMb: Math.round(weights * 0.35 + overhead) },
          { method: 'fp8', bits: 8, estimatedVramMb: Math.round(weights * 0.55 + overhead) },
        ],
        // Bare backend shape — the peeler's lone-array rule strips {options} to the
        // QuantizationOption[] the console panel consumes.
      })
    },
  },
  {
    method: 'POST',
    pattern: '/quantization/pre-quantize',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      const versionId = typeof b.versionId === 'string' ? b.versionId : typeof b.sourceVersionId === 'string' ? b.sourceVersionId : undefined
      if (!requireFields(ctx, { ...b, versionId }, ['versionId', 'method', 'bits'])) return
      const version = ctx.db.versions.find((v) => v.id === versionId && v.orgId === org.orgId)
      if (!version) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
      if (version.source === 'hub' && !version.stagedAt) {
        fail(ctx, 409, 'quantization.VERSION_NOT_STAGED', 'Version weights are still on the hub — pin to storage first (POST /hub-import/versions/:versionId/pin)')
        return
      }
      const method = String(b.method)
      const bits = Number(b.bits)
      if (!['awq', 'gptq', 'gguf'].includes(method) || ![4, 8].includes(bits)) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'method must be awq|gptq|gguf and bits 4|8')
        return
      }
      const siblings = ctx.db.versions.filter((v) => v.modelId === version.modelId)
      const now = isoNow(ctx.db.now)
      const derived: ModelVersionRow = {
        id: newId('ver'),
        orgId: org.orgId,
        modelId: version.modelId,
        versionNumber: siblings.reduce((max, v) => Math.max(max, v.versionNumber), 0) + 1,
        tag: `${method}${bits}`,
        lifecycleState: 'available', // backend pre-quantize returns an available derived version
        visibility: 'private',
        manifestUri: `models/${org.orgId}/${version.modelId}/${siblings.length + 1}/manifest.json`,
        detectionResult: version.detectionResult,
        lineageType: 'quantize',
        parentModelId: version.modelId,
        parentVersionId: version.id,
        sourceJobId: newId('qjob'),
        createdAt: now,
        updatedAt: now,
      }
      ctx.db.versions.push(derived)
      ok(ctx, 200, { version: derived, manifest: fakeManifest(derived), jobId: derived.sourceJobId, costCny: 1.84 })
    },
  },
  {
    method: 'POST',
    pattern: '/quantization/select',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['versionId'])) return
      const version = ctx.db.versions.find((v) => v.id === b.versionId && v.orgId === org.orgId)
      if (!version) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
      if (version.source === 'hub' && !version.stagedAt) {
        fail(ctx, 409, 'quantization.VERSION_NOT_STAGED', 'Version weights are still on the hub — pin to storage first (POST /hub-import/versions/:versionId/pin)')
        return
      }
      const method = String(b.userPreference ?? b.method ?? 'bitsandbytes_4bit')
      const minVram = version.detectionResult?.minVramMb ?? 16384
      const weights = minVram * 0.82
      const overhead = minVram * 0.18 + 1536
      const est = (factor: number) => Math.round(weights * factor + overhead)
      // bitsandbytes realtime — runtime selection only, no derived version.
      ok(ctx, 200, {
        selection: { method, bits: method === 'fp8' ? 8 : 4, estimatedVramMb: est(method === 'fp8' ? 0.55 : 0.35), quantized: true, source: typeof b.userPreference === 'string' ? 'user_preference' : 'auto' },
        fallbackChain: [
          { method: 'awq', bits: 4, reason: 'compatible', estimatedVramMb: est(0.3) },
          { method: 'gguf', bits: 4, reason: 'universal', estimatedVramMb: est(0.35) },
          { method: 'fp16', bits: 16, reason: 'fp16', estimatedVramMb: minVram },
        ],
      })
    },
  },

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

  // ── Pool / Queue / Dispatch (read-only ops) ──
  {
    method: 'GET',
    pattern: '/pool/state',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      const nodes = ctx.db.deployments
        .filter((d) => d.state === 'ready')
        .slice(0, 4)
        .map((d, i) => ({
          nodeId: `mock-node-${i + 1}`,
          providerId: 'mock',
          gpuType: d.gpuType,
          gpuCount: d.gpuCount,
          endpoint: `mock-node-${i + 1}.internal:8080`,
          state: 'ready',
          preemptible: false,
        }))
      ok(ctx, 200, {
        state: { nodes, deploymentRequestCounts: {}, warmNodes: nodes.slice(0, 1) },
        pool: {
          // `pool` alias — the console unwraps `.pool` when present
          warm: { targetSize: 2, currentSize: nodes.length, gpuType: 'A100-80G' },
          directives: [
            { gpuType: 'A100-80G', minIdle: 1, maxIdle: 2, enabled: true },
            { gpuType: 'L20-48G', minIdle: 0, maxIdle: 1, enabled: true },
          ],
          reclaimAfterSeconds: 900,
        },
      })
    },
  },


  {
    method: 'GET',
    pattern: '/queue/state',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      ok(ctx, 200, {
        policyId: 'fifo-default',
        entries: [],
        length: 0,
        queue: { depth: 0, oldestEnqueuedAt: null, order: [], policy: 'fifo', maxConcurrency: 5 },
      })
    },
  },
  {
    method: 'GET',
    pattern: '/dispatch/runtimes',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      ok(ctx, 200, {
        runtimes: [
          { runtimeId: 'vllm', activeLoads: ctx.db.deployments.filter((d) => d.state === 'ready').length, version: '0.6.3', healthy: true },
          { runtimeId: 'sglang', activeLoads: 0, version: '0.3.6', healthy: true },
        ],
      })
    },
  },
  {
    method: 'GET',
    pattern: '/dispatch/runtimes/:runtimeId/health',
    handler: (ctx) => {
      ok(ctx, 200, { runtimeId: ctx.params.runtimeId, activeLoads: 0, healthy: true })
    },
  },
  {
    method: 'GET',
    pattern: '/dispatch/frameworks',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      ok(ctx, 200, {
        frameworks: [
          { frameworkId: 'llama_factory', activeJobs: ctx.db.jobs.filter((j) => !['completed', 'cancelled', 'failed'].includes(j.state)).length, healthy: true },
        ],
      })
    },
  },
  {
    method: 'GET',
    pattern: '/dispatch/frameworks/:frameworkId/health',
    handler: (ctx) => {
      ok(ctx, 200, { frameworkId: ctx.params.frameworkId, activeJobs: 0, healthy: true })
    },
  },
]

function clampLimit(raw: string | null): number {
  const n = Number(raw ?? 20)
  if (!Number.isFinite(n) || n <= 0) return 20
  return Math.min(100, Math.floor(n))
}
