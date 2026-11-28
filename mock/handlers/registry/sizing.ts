
import { fail, ok, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import { isOperator } from '../../operators'
import type { DeploymentRow } from '../../rows'
import { bodyObject, detectFromName, planFromDetection, requireFields, resolveOrg, serverlessEstimate } from '../util'

export const registrySizingRoutes: Route[] = [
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
        declaredSpec: null,
        reservedDuration: null,
        reservedQuoteHandle: null,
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
