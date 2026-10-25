// Serverless (ADR-0041) — estimates and the serverless deploy.
// Split from handlers/registry.ts (#37).
//
// The metered sizing routes are GONE: the console's deploy path is
// reserved-only, so it never sizes a machine and never asks for a monthly
// card-hour quote.

import { fail, ok, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import { isOperator } from '../../operators'
import type { DeploymentRow } from '../../rows'
import { bodyObject, detectFromName, planFromDetection, requireFields, resolveOrg, serverlessEstimate } from '../util'

export const registrySizingRoutes: Route[] = [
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
      // ADR-0041: the serverless CREATE is operator-roster-gated
      // (`requireMeteredOperator` → 403 deployment-lifecycle.OPERATOR_ONLY) —
      // like the metered create. The FREE ESTIMATE above is not: it publishes
      // no row and no machine.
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
        // ADR-0052 (#47) — a serverless row promises nothing: no declared
        // spec, no package term.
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
