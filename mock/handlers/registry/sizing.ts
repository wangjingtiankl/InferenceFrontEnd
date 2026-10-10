// Sizing + serverless (ADR-0041) — plans, override validation, quotes, estimates.
// Split from handlers/registry.ts (#37).

import { fail, ok, type Route } from '../../router'
import { newId, isoNow, GPU_CATALOG } from '../../db'
import type { DeploymentRow } from '../../rows'
import { bodyObject, detectFromName, planFromDetection, requireFields, resolveOrg, serverlessEstimate } from '../util'

export const registrySizingRoutes: Route[] = [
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
  // trigger below answers 200 too. 1.3× redundancy over the internal token cost
  // unit; ~800/paramB tokens/s single-stream (parameterCount is in billions).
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
]
