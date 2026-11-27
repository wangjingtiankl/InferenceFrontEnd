// GPU catalog/capacity + deployment lifecycle — tenant-side create/list/patch/
// delete, timeline, and the reserved (Track B prepaid) routes. The reserved
// domain is split by surface, mirroring the backend (ADR-0052 ticket #47):
// ./reserved.ts (the buy path), ./reservedOptions.ts (the menu read face),
// ./reservedRenew.ts (the renewal) — all three on the shared basis in
// ./reservedBasis.ts. The published band table is retired (ADR-0052
// §billing face): the band is machine, so the tenant's price is the quote's.
//
// The deployment entity is a purchase PROMISE (`declaredSpec` +
// `reservedDuration`), never a machine: the row keeps the machine facts as
// fulfillment evidence, the wire does not publish them (see
// `toWireDeployment`).

import { fail, ok, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import { isOperator } from '../../operators'
import type { Db, DeploymentFailureFactRow, DeploymentRow } from '../../rows'
import { setDeploymentState } from '../../machines'
import { bodyObject, clampLimit, notFoundInOrg, requireActiveProject, requireFields, resolveOrg, toWireDeployment } from '../util'
import { registryReservedOptionsRoutes } from './reservedOptions'
import { registryReservedRenewRoutes } from './reservedRenew'
import { registryReservedRoutes } from './reserved'

/** The deployment state enum — the mock keeps its OWN copy of the wire values:
 *  a VALUE import from src/lib/states would couple the mock bundle to the
 *  console (the mock stays runtime-independent of src/). */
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
  // ── GPU ──
  {
    method: 'GET',
    pattern: '/gpu/catalog',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      // Backend shape: { catalog: { specs, offerings, lastRefreshedAt } } — tenant
      // view carries {spec, preemptible} offerings only: no providerId, no
      // pricePerGpuHour, no pricing key (issue 11 item 3).
      // The envelope peel leaves {catalog}; no console consumer digs it any
      // more (ADR-0052: the tenant never picks a card), so the route mirrors
      // the backend's shape for operator tooling only.
      const specs = ctx.db.gpuTypes.map((g) => ({
        id: g.id,
        name: g.id,
        vramGb: Math.round(g.vramMb / 1024),
      }))
      const offerings: Record<string, unknown> = {}
      for (const g of ctx.db.gpuTypes) {
        const entries: Array<Record<string, unknown>> = [{ spec: { id: g.id, name: g.id, vramGb: Math.round(g.vramMb / 1024) }, preemptible: false }]
        // ADR-0045 multi-GPU fixture: the H20 fleet stocks an 8-card chassis —
        // a second offering per gpuType is how a multi-card formation shows up.
        if (g.id === 'H20-96G') {
          entries.push({ spec: { id: g.id, name: `${g.id} 8-card`, vramGb: Math.round(g.vramMb / 1024) }, preemptible: false })
        }
        offerings[g.id] = entries
      }
      ok(ctx, 200, { catalog: { specs, offerings, lastRefreshedAt: isoNow(ctx.db.now) } })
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
      const stateFilter = ctx.query.get('state')
      // Backend parity: an unknown enum value is a PARSE failure → 400, never a
      // silent "no rows" (the training/jobs list answers the same way).
      if (stateFilter && !DEPLOYMENT_STATES.includes(stateFilter as DeploymentRow['state'])) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `Unknown state filter ${stateFilter}`)
        return
      }
      const limit = clampLimit(ctx.query.get('limit') ?? '50')
      const rows = ctx.db.deployments
        .filter((d) => d.orgId === org.orgId && (!stateFilter || d.state === stateFilter))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      // total counts the same filtered set, independent of limit.
      ok(ctx, 200, { deployments: rows.slice(0, limit).map(toWireDeployment), total: rows.length })
    },
  },
  {
    // GET /deployments/metered-eligibility — ADR-0041 UI affordance: consoles
    // read this to hide the metered option instead of hitting the roster 403
    // at submit. The flag is USER-level and platform-wide: the SAME roster
    // that gates /admin/* (backend: operatorIds.has(user.id)).
    method: 'GET',
    pattern: '/deployments/metered-eligibility',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      // Backend middleware stack: [resolveOrg, requireUser] — an anonymous
      // caller is refused before the flag is read.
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
      // ADR-0041: a metered create is operator-roster-gated
      // (`requireMeteredOperator` → 403 deployment-lifecycle.OPERATOR_ONLY). The
      // console's deploy path is reserved-only, so this surface is an operator
      // tool — a tenant session must be refused here, exactly like the backend.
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
      // gh #199 — optional client-project attribution (404 foreign / 409 archived).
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
        runtimeConfig: (plan.runtimeConfig as Record<string, unknown> | undefined) ?? { runtime: 'vllm', gpuMemoryUtilization: 0.9 },
        idleTimeoutSeconds: Number(b.idleTimeoutSeconds ?? 300) || 300,
        endpointUrl: null,
        // ADR-0041 billing surface — required on every wire row (backend
        // deploymentSchema): paygo creates land metered, unpinned, unreserved.
        billingMode: 'metered',
        keepWarm: false,
        reservedUntil: null,
        // ADR-0052 (#47) — a metered row promises nothing: no declared spec,
        // no package term. The console never invents a promise for it.
        declaredSpec: null,
        reservedDuration: null,
        reservedQuoteHandle: null,
        // `deployments.deployment.created` — emitted at row creation; cause
        // mirrors the real payload-derived `model <id> (<versionId>)`.
        events: [{ kind: 'deployments.deployment.created', cause: `model ${model.id} (${version.id})`, at: nowIso }],
        stateChangedAt: ctx.db.now(),
        createdAt: nowIso,
        updatedAt: nowIso,
      }

      ctx.db.deployments.push(deployment)
      ok(ctx, 200, { deployment: toWireDeployment(deployment) })
    },
  },
  // ── Reserved (ADR-0052 / #47) — quote → handle → purchase → renew.
  // Spread BEFORE the `/deployments/:deploymentId` routes: the router takes
  // the FIRST match, so the static reserved paths must win over the
  // parameterised one.
  ...registryReservedOptionsRoutes,
  ...registryReservedRoutes,
  ...registryReservedRenewRoutes,
  {
    // Durable failure face (gh #303). This reads a separate fact store because
    // the backend DELETE hard-deletes the deployment row itself.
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
      const d = ctx.db.deployments.find((x) => x.id === ctx.params.deploymentId && x.orgId === org.orgId)
      if (!d) return void notFoundInOrg(ctx, 'deployment-lifecycle.DEPLOYMENT_NOT_FOUND', 'Deployment')
      // Contract §6.1: DELETE → failed (releases nodes); replacement must be created new.
      // Snapshot the durable failure fact before the transition overwrites a
      // clean row's state; failedAt stays the original failure's timestamp.
      recordDeploymentFailureFact(ctx.db, d, isoNow(ctx.db.now))
      setDeploymentState(ctx.db, d, 'failed', ctx.db.now())
      d.endpointUrl = null
      // `deployments.deployment.deleted` — emitted after the failed transition
      // in the real service; appended after setDeploymentState for the same order.
      d.events.push({ kind: 'deployments.deployment.deleted', at: isoNow(ctx.db.now) })
      ok(ctx, 200, { deleted: true })
    },
  },
]
