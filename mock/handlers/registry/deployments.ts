// GPU catalog/capacity + deployment lifecycle — tenant-side create/list/patch/
// delete, reserved (Track B prepaid) + renew + timeline. Split (#37).

import { fail, ok, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import type { DeploymentRow } from '../../rows'
import { setDeploymentState } from '../../machines'
import { bodyObject, clampLimit, hashInt, notFoundInOrg, requireActiveProject, requireFields, resolveOrg } from '../util'

// Published reserved-endpoint packages (ADR-0041 Track B). The list is
// platform-wide, so the mock publishes every band regardless of the org's
// catalog. Figures mirror the backend basis exactly: the band's card-hour
// rate per GPU-second (GH #200 — repriced off source cost 2026-10-12)
// × card count × window seconds × tier multiplier, ceil'd to CNY cents.
const MOCK_PACKAGE_RATE_CNY_PER_CARD_HOUR: Record<string, number> = {
  '24G': 2.6,
  '48G': 5.5,
  '80G': 18,
  '80G-H': 33,
}

const MOCK_PACKAGE_TIERS: Record<string, { seconds: number; multiplier: number }> = {
  day: { seconds: 86_400, multiplier: 1.8 },
  week: { seconds: 604_800, multiplier: 1.4 },
  month: { seconds: 2_592_000, multiplier: 1.3 },
  quarter: { seconds: 7_776_000, multiplier: 1.15 },
}

/** VRAM floors, most-capable first — the band a non-member card satisfies
 *  (80G-H is membership-only, so it is never inferred; same rule as
 *  `src/lib/gpuBands.ts`). */
const MOCK_PACKAGE_BAND_FLOORS_GB = [80, 48, 24]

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
    // GET /deployments/reserved/packages — the published price list the
    // console and the deploy wizard render (ADR-0041 Track B). `gpuType`
    // narrows to one band (a band key, or a catalog card resolved by its VRAM
    // floor — the mock catalog carries no membership map, so a non-member card
    // resolves by floor where prod would refuse it); an unpriced value is a
    // 400, never an empty list, like the backend.
    method: 'GET',
    pattern: '/deployments/reserved/packages',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      const gpuCountRaw = ctx.query.get('gpuCount')
      const gpuCount = gpuCountRaw === null ? 1 : Number(gpuCountRaw)
      if (!Number.isInteger(gpuCount) || gpuCount < 1) {
        return void fail(ctx, 400, 'core.INVALID_ARGUMENT', 'gpuCount must be a positive integer', { param: 'gpuCount' })
      }
      const gpuType = ctx.query.get('gpuType')
      let bands = Object.keys(MOCK_PACKAGE_RATE_CNY_PER_CARD_HOUR)
      if (gpuType !== null) {
        let band = gpuType in MOCK_PACKAGE_RATE_CNY_PER_CARD_HOUR ? gpuType : undefined
        if (band === undefined) {
          const vramMb = ctx.db.gpuTypes.find((g) => g.id === gpuType)?.vramMb
          const floor = vramMb === undefined ? undefined : MOCK_PACKAGE_BAND_FLOORS_GB.find((gb) => vramMb >= gb * 1024)
          band = floor === undefined ? undefined : `${floor}G`
        }
        if (band === undefined) {
          return void fail(ctx, 400, 'core.INVALID_ARGUMENT', `No published package for GPU type ${gpuType}`, { param: 'gpuType' })
        }
        bands = [band]
      }
      const packages = bands.flatMap((gpuBand) =>
        Object.entries(MOCK_PACKAGE_TIERS).map(([duration, tier]) => ({
          gpuBand,
          duration,
          seconds: tier.seconds,
          multiplier: tier.multiplier,
          priceCents: Math.ceil(
            ((MOCK_PACKAGE_RATE_CNY_PER_CARD_HOUR[gpuBand] as number) / 3600) *
              gpuCount *
              tier.seconds *
              tier.multiplier *
              100,
          ),
        })),
      )
      ok(ctx, 200, { gpuCount, packages })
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
      // gh #199 — optional client-project attribution (404 foreign / 409 archived).
      let projectId: string | null = null
      if (b.projectId !== undefined) {
        const project = requireActiveProject(ctx, org.orgId, b.projectId)
        if (!project) return
        projectId = project.id
      }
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
        projectId,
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
      // gh #199 — the prepaid draw lands as a `reserved_endpoint` ledger
      // debit attributed to the project (what /projects/:id/usage sums);
      // idempotent on the deployment id, not the idempotencyKey field.
      if (projectId) {
        const drawKey = `reserved-purchase:${deployment.id}`
        if (!ctx.db.contractBalanceEntries.some((e) => e.idempotencyKey === drawKey)) {
          let balance = ctx.db.contractBalances.find((x) => x.orgId === org.orgId)
          if (!balance) {
            balance = { id: newId('bal'), orgId: org.orgId, balanceCents: 0, remainderMillicents: 0, expiresAt: null, state: 'active', createdAt: nowIso, updatedAt: nowIso }
            ctx.db.contractBalances.push(balance)
          }
          ctx.db.contractBalanceEntries.push({
            id: newId('ent'),
            orgId: org.orgId,
            balanceId: balance.id,
            direction: 'debit',
            amountCents: paidCents,
            meterKey: 'reserved_endpoint',
            projectId,
            idempotencyKey: drawKey,
            createdAt: nowIso,
          })
        }
      }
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
]
