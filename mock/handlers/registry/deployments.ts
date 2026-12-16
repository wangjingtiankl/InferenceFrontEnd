
import { fail, ok, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import { isOperator } from '../../operators'
import type { Db, DeploymentFailureFactRow, DeploymentRow } from '../../rows'
import { setDeploymentState } from '../../machines'
import { bodyObject, clampLimit, notFoundInOrg, requireActiveProject, requireFields, resolveOrg, toWireDeployment } from '../util'
import { registryReservedOptionsRoutes } from './reservedOptions'
import { registryReservedRenewRoutes } from './reservedRenew'
import { registryReservedRoutes } from './reserved'

const DEPLOYMENT_STATES: DeploymentRow['state'][] = [
  'creating',
  'provisioning',
  'loading',
  'ready',
  'idle',
  'scaling_down',
  'scaled_to_zero',
  'cold_starting',
  'training_hold',
  'failed',
]

function recordDeploymentFailureFact(
  db: Db,
  deployment: DeploymentRow,
  deletedAt: string | null,
): void {
  const failedEvent = [...deployment.events]
    .reverse()
    .find((event) => event.kind === 'deployments.deployment.failed')
  const fact: DeploymentFailureFactRow = {
    deploymentId: deployment.id,
    orgId: deployment.orgId,
    failureCode: deployment.failure?.code ?? null,
    failureMessage: deployment.failure?.cause ?? null,
    failedAt: deployment.failure
      ? failedEvent?.at ?? (deployment.state === 'failed' ? deployment.updatedAt : null)
      : null,
    deletedAt,
  }
  const index = db.deploymentFailureFacts.findIndex(
    (existing) => existing.deploymentId === deployment.id && existing.orgId === deployment.orgId,
  )
  if (index >= 0) db.deploymentFailureFacts[index] = fact
  else db.deploymentFailureFacts.push(fact)
}

export const registryDeploymentRoutes: Route[] = [
  {
    method: 'GET',
    pattern: '/gpu/catalog',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      const specs = ctx.db.gpuTypes.map((g) => ({
        id: g.id,
        name: g.id,
        vramGb: Math.round(g.vramMb / 1024),
      }))
      const offerings: Record<string, unknown> = {}
      for (const g of ctx.db.gpuTypes) {
        const entries: Array<Record<string, unknown>> = [{ spec: { id: g.id, name: g.id, vramGb: Math.round(g.vramMb / 1024) }, preemptible: false }]
        if (g.id === 'H20-96G') {
          entries.push({ spec: { id: g.id, name: `${g.id} 8-card`, vramGb: Math.round(g.vramMb / 1024) }, preemptible: false })
        }
        offerings[g.id] = entries
      }
      ok(ctx, 200, { catalog: { specs, offerings, lastRefreshedAt: isoNow(ctx.db.now) } })
    },
  },

  {
    method: 'GET',
    pattern: '/deployments',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const stateFilter = ctx.query.get('state')
      if (stateFilter && !DEPLOYMENT_STATES.includes(stateFilter as DeploymentRow['state'])) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `Unknown state filter ${stateFilter}`)
        return
      }
      const limit = clampLimit(ctx.query.get('limit') ?? '50')
      const rows = ctx.db.deployments
        .filter((d) => d.orgId === org.orgId && (!stateFilter || d.state === stateFilter))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      ok(ctx, 200, { deployments: rows.slice(0, limit).map(toWireDeployment), total: rows.length })
    },
  },
  {
    method: 'GET',
    pattern: '/deployments/metered-eligibility',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      ok(ctx, 200, { meteredCreateAllowed: isOperator(ctx.user.id) })
    },
  },
  {
    method: 'POST',
    pattern: '/deployments',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      if (!isOperator(ctx.user.id)) {
        fail(ctx, 403, 'deployment-lifecycle.OPERATOR_ONLY', 'Metered endpoint creation is operator-only')
        return
      }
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
      const plan = b.plan && typeof b.plan === 'object' ? (b.plan as Record<string, unknown>) : b
      const gpuType = String(plan.gpuType ?? 'A100-80G')
      const gpu = ctx.db.gpuTypes.find((g) => g.id === gpuType)
      if (!gpu) {
        fail(ctx, 400, 'gpu-sizing.GPU_TYPE_UNKNOWN', `Unknown gpuType ${gpuType}`)
        return
      }
      const runtimeConfig = (plan.runtimeConfig as Record<string, unknown> | undefined) ?? { runtime: 'vllm', gpuMemoryUtilization: 0.9 }
      const extra = runtimeConfig.extra && typeof runtimeConfig.extra === 'object' ? (runtimeConfig.extra as Record<string, unknown>) : undefined
      if (extra?.requireShelf === true && (!version.manifestUri || /noshelf/i.test(model.name))) {
        fail(ctx, 409, 'deployment-lifecycle.PROVISIONING_FAILED', 'Shelf-required deployment has no identifiable model artifacts')
        return
      }
      const gpuCount = Math.max(1, Number(plan.gpuCount ?? 1) || 1)
      let projectId: string | null = null
      if (b.projectId !== undefined) {
        const project = requireActiveProject(ctx, org.orgId, b.projectId)
        if (!project) return
        projectId = project.id
      }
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
        projectId,
        tensorParallelSize: Number(plan.tensorParallelSize ?? 1) || 1,
        pipelineParallelSize: Number(plan.pipelineParallelSize ?? 1) || 1,
        runtimeConfig,
        idleTimeoutSeconds: Number(b.idleTimeoutSeconds ?? 300) || 300,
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
      ok(ctx, 200, { deployment: toWireDeployment(deployment) })
    },
  },
  ...registryReservedOptionsRoutes,
  ...registryReservedRoutes,
  ...registryReservedRenewRoutes,
  {
    method: 'GET',
    pattern: '/deployments/:deploymentId/failure',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const fact = ctx.db.deploymentFailureFacts.find(
        (x) => x.deploymentId === ctx.params.deploymentId && x.orgId === org.orgId,
      )
      if (!fact) return void notFoundInOrg(ctx, 'deployment-lifecycle.DEPLOYMENT_NOT_FOUND', 'Deployment')
      ok(ctx, 200, {
        deploymentId: fact.deploymentId,
        failureCode: fact.failureCode,
        failureMessage: fact.failureMessage,
        failedAt: fact.failedAt,
        deletedAt: fact.deletedAt,
        logTailAvailable: false,
      })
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
      ok(ctx, 200, { deployment: toWireDeployment(d) })
    },
  },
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
        recordDeploymentFailureFact(ctx.db, d, null)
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
      ok(ctx, 200, { deployment: toWireDeployment(d) })
    },
  },
  {
    method: 'DELETE',
    pattern: '/deployments/:deploymentId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const index = ctx.db.deployments.findIndex((x) => x.id === ctx.params.deploymentId && x.orgId === org.orgId)
      if (index < 0) return void notFoundInOrg(ctx, 'deployment-lifecycle.DEPLOYMENT_NOT_FOUND', 'Deployment')
      const d = ctx.db.deployments[index]!
      if (d.state === 'training_hold') {
        fail(ctx, 409, 'deployment-lifecycle.INVALID_STATE_TRANSITION', `Deployment ${d.id} is paused for training — release the hold or let the bound job finish before deleting`)
        return
      }
      recordDeploymentFailureFact(ctx.db, d, isoNow(ctx.db.now))
      ctx.db.deployments.splice(index, 1)
      ok(ctx, 200, { deleted: true })
    },
  },
]
