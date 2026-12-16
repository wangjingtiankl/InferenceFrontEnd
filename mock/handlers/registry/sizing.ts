import { fail, ok, type Route } from '../../router'
import { newId, isoNow, GPU_CATALOG } from '../../db'
import { isOperator } from '../../operators'
import type { DeploymentRow, DetectionResultRow } from '../../rows'
import { bodyObject, detectFromName, planFromDetection, requireFields, resolveOrg, serverlessEstimate } from '../util'
import { matchDedicatedProfile, toDedicatedPlanSummary, toDedicatedPublicSummary } from './dedicatedProfiles'

export const registrySizingRoutes: Route[] = [
  {
    method: 'POST',
    pattern: '/sizing/plan',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      if (!isOperator(ctx.user.id)) {
        fail(ctx, 403, 'admin-guard.NOT_OPERATOR', 'Operator-only route')
        return
      }
      const b = bodyObject(ctx)
      const detection = b.detection as DetectionResultRow | undefined
      const gpuCatalog = b.gpuCatalog as Record<string, unknown> | undefined
      if (!detection || typeof detection !== 'object' || !gpuCatalog || typeof gpuCatalog !== 'object') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'Body must be {detection, gpuCatalog, versionId?, overrides?, slo?}')
        return
      }
      const overrides = (b.overrides && typeof b.overrides === 'object' ? b.overrides : {}) as Record<string, unknown>
      const versionId = typeof b.versionId === 'string' ? b.versionId : undefined
      const version = versionId ? ctx.db.versions.find((v) => v.id === versionId && v.orgId === org.orgId) : undefined
      const model = version ? ctx.db.models.find((m) => m.id === version.modelId && m.orgId === org.orgId) : undefined
      const basePlan = planFromDetection(detection)
      const gpuType = typeof overrides.gpuType === 'string' && overrides.gpuType ? overrides.gpuType : basePlan.gpuType
      const gpuInfo = GPU_CATALOG.find((g) => g.id === gpuType)
      if (!gpuInfo) {
        fail(ctx, 400, 'gpu-sizing.GPU_TYPE_UNAVAILABLE', `Unknown gpuType ${gpuType}`)
        return
      }
      const gpuCount = typeof overrides.gpuCount === 'number' && overrides.gpuCount >= 1 ? Math.floor(overrides.gpuCount) : basePlan.gpuCount
      const profile = matchDedicatedProfile(ctx.db, model, version, gpuType)
      const overrideExtra = overrides.extra && typeof overrides.extra === 'object' ? (overrides.extra as Record<string, unknown>) : {}
      const requireShelf =
        typeof overrideExtra.requireShelf === 'boolean'
          ? overrideExtra.requireShelf
          : (profile?.requireShelf ?? false)
      const extra: Record<string, unknown> = {
        ...profile?.extra,
        ...overrideExtra,
        requireShelf,
      }
      const plan = {
        gpuType,
        gpuCount,
        tensorParallelSize: typeof overrides.tensorParallelSize === 'number' ? overrides.tensorParallelSize : 1,
        pipelineParallelSize: 1,
        vramBreakdown: {},
        runtimeConfig: {
          runtime: profile?.engine ?? 'vllm',
          gpuMemoryUtilization: typeof overrides.gpuMemoryUtilization === 'number' ? overrides.gpuMemoryUtilization : 0.9,
          ...(profile?.quantization ? { quantization: profile.quantization } : {}),
          ...(overrides.quantization ? { quantization: overrides.quantization } : {}),
          ...(profile?.kvDtype ? { kvDtype: profile.kvDtype } : {}),
          ...(overrides.kvDtype ? { kvDtype: overrides.kvDtype } : {}),
          ...(profile?.maxModelLen ? { maxModelLen: profile.maxModelLen } : {}),
          ...(typeof overrides.maxModelLen === 'number' ? { maxModelLen: overrides.maxModelLen } : {}),
          extra,
        },
        warnings: [],
        costPreview: {
          hourlyCostCny: Number((gpuInfo.pricePerSecondCny * gpuCount * 3600).toFixed(2)),
        },
        ...(profile
          ? {
              dedicatedProfile: toDedicatedPlanSummary(profile),
              dedicated: toDedicatedPublicSummary(profile),
            }
          : {}),
      }
      ok(ctx, 200, { plan })
    },
  },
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
      const versionId = typeof b.versionId === 'string' ? b.versionId : undefined
      const version = versionId ? ctx.db.versions.find((v) => v.id === versionId && v.orgId === org.orgId) : undefined
      const model = version ? ctx.db.models.find((m) => m.id === version.modelId && m.orgId === org.orgId) : undefined
      const profile = matchDedicatedProfile(ctx.db, model, version)
      ok(ctx, 200, {
        estimate: {
          ...serverlessEstimate(detection, b.slo as { ttftSensitive?: boolean } | undefined),
          ...(profile ? { dedicated: toDedicatedPublicSummary(profile) } : {}),
        },
      })
    },
  },
  {
    method: 'POST',
    pattern: '/deployments/serverless',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      if (!isOperator(ctx.user.id)) {
        fail(ctx, 403, 'deployment-lifecycle.OPERATOR_ONLY', 'Metered endpoint creation is operator-only')
        return
      }
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['modelId', 'versionId'])) return
      const model = ctx.db.models.find((m) => m.id === b.modelId && m.orgId === org.orgId && m.lifecycleState !== 'deleted')
      const version = ctx.db.versions.find((v) => v.id === b.versionId && v.orgId === org.orgId && v.lifecycleState !== 'deleted')
      if (!model || !version || version.modelId !== model.id) {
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
      const plan = planFromDetection(detection)
      const profile = matchDedicatedProfile(ctx.db, model, version, plan.gpuType)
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
        runtimeConfig: {
          runtime: profile?.engine ?? 'vllm',
          gpuMemoryUtilization: 0.9,
          ...(profile ? { extra: { requireShelf: profile.requireShelf } } : {}),
        },
        idleTimeoutSeconds: 300,
        endpointUrl: null,
        billingMode: 'metered',
        keepWarm: false,
        reservedUntil: null,
        declaredSpec: null,
        reservedDuration: null,
        reservedQuoteHandle: null,
        events: [{ kind: 'deployments.deployment.created', cause: `model ${model.id} (${version.id})`, at: nowIso }],
        stateChangedAt: ctx.db.now(),
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      ctx.db.deployments.push(deployment)
      ok(ctx, 200, {
        deploymentId: deployment.id,
        ...serverlessEstimate(detection, b.slo as { ttftSensitive?: boolean } | undefined),
        ...(profile ? { dedicated: toDedicatedPublicSummary(profile) } : {}),
      })
    },
  },
]
