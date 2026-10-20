// Client projects (gh #199 slice 1) — /projects CRUD, usage rollup over the
// balance-ledger debits, delivery manifests + white-label export. Wire parity
// with src/modules/projects: foreign-org is the same 404 as missing (no
// existence leak); archived refuses NEW attribution/packaging (409) but stays
// readable; usage sums debits by meterKey (storage is org-level, never here).
//
// The workload handlers (datasets/training/eval/deployments) stamp `projectId`
// at create via `requireActiveProject` in ../util — ONE shared attribution gate
// mirroring the gate the backend enforces per module.
import { fail, ok, type Ctx, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import type { ContractBalanceEntryRow } from '../../rows'
import { bodyObject, notFoundInOrg, requireFields, resolveOrg } from '../util'

/** Materialize this project's settlement-ledger debits once per source row
 *  (idempotency key = `proj-usage:<meter>:<refId>`) so the usage rollup reads
 *  the same durable-ledger shape the backend's sumProjectSpend sums.
 *  Only terminal workloads mint — a still-running job keeps accruing and a
 *  minted entry must never under-freeze it. */
function mintProjectDebits(ctx: Ctx, orgId: string, projectId: string): void {
  const push = (meterKey: string, refId: string, amountCents: number): void => {
    const amount = Math.max(0, Math.round(amountCents))
    if (amount <= 0) return
    const idempotencyKey = `proj-usage:${meterKey}:${refId}`
    if (ctx.db.contractBalanceEntries.some((e) => e.idempotencyKey === idempotencyKey)) return
    let balance = ctx.db.contractBalances.find((b) => b.orgId === orgId)
    if (!balance) {
      const now = isoNow(ctx.db.now)
      balance = { id: newId('bal'), orgId, balanceCents: 0, remainderMillicents: 0, expiresAt: null, state: 'active', createdAt: now, updatedAt: now }
      ctx.db.contractBalances.push(balance)
    }
    const entry: ContractBalanceEntryRow = {
      id: newId('ent'),
      orgId,
      balanceId: balance.id,
      direction: 'debit',
      amountCents: amount,
      meterKey,
      projectId,
      idempotencyKey,
      createdAt: isoNow(ctx.db.now),
    }
    ctx.db.contractBalanceEntries.push(entry)
  }
  // Inference — billed lines attributed via their deployment's projectId.
  const projectDeployments = new Set(ctx.db.deployments.filter((d) => d.orgId === orgId && d.projectId === projectId).map((d) => d.id))
  for (const line of ctx.db.billingLines) {
    if (line.orgId === orgId && projectDeployments.has(line.deploymentId)) {
      push('inference_gpu_seconds', line.id, line.costCny * 100)
    }
  }
  // Training — terminal jobs only; elapsed × cards × the card's per-second rate.
  for (const job of ctx.db.jobs) {
    if (job.orgId !== orgId || job.projectId !== projectId) continue
    if (job.state !== 'completed' && job.state !== 'failed' && job.state !== 'cancelled') continue
    const gpu = ctx.db.gpuTypes.find((g) => g.id === job.gpuType)
    const seconds = Math.max(0, Math.round((new Date(job.updatedAt).getTime() - new Date(job.createdAt).getTime()) / 1000))
    push('training_gpu_seconds', job.id, seconds * job.gpuCount * (gpu?.pricePerSecondCny ?? 0) * 100)
  }
  // Eval — completed runs bill the legs that ran (same basis as /billing/eval/charges).
  for (const run of ctx.db.evalRuns) {
    if (run.orgId !== orgId || run.projectId !== projectId || run.state !== 'completed' || !run.candidateSummary) continue
    push('eval_gpu_seconds', run.id, (run.candidateSummary.costCny + (run.baseSummary?.costCny ?? 0)) * 100)
  }
}

/** The four meters the project rollup sums — lines must foot to it. */
const SPEND_METERS = new Set(['inference_gpu_seconds', 'training_gpu_seconds', 'eval_gpu_seconds', 'reserved_endpoint'])

/** The project's charge lines — mint the ledger lazily (same as /usage),
 *  then read every project debit back out. `refId` recovers from the mock's
 *  own key shapes (`proj-usage:{meter}:{ref}` minted here,
 *  `reserved-purchase:{dep}` written by the reserved purchase,
 *  `reserved-endpoint-renew:{dep}:{base}` written by its renewal, and any
 *  caller-keyed debit keeps its tail field). Labels resolve to the
 *  deployment name where the ref is a deployment — the real backend does
 *  the same via its injected refs; jobs/runs stay bare ids. */
function spendLines(
  ctx: Ctx,
  orgId: string,
  projectId: string,
): { meterKey: string; cents: number; refId: string | null; refLabel: string | null; occurredAt: string }[] {
  mintProjectDebits(ctx, orgId, projectId)
  return ctx.db.contractBalanceEntries
    .filter(
      (e) =>
        e.orgId === orgId &&
        e.direction === 'debit' &&
        e.projectId === projectId &&
        e.meterKey !== null &&
        SPEND_METERS.has(e.meterKey),
    )
    .map((e) => {
      const seg = e.idempotencyKey.split(':')
      const refId =
        seg[0] === 'proj-usage'
          ? (seg[2] ?? null)
          : seg[0] === 'reserved-purchase' || seg[0] === 'reserved-endpoint-renew'
            ? (seg[1] ?? null)
            : null
      const dep = refId === null ? null : (ctx.db.deployments.find((d) => d.id === refId && d.orgId === orgId) ?? null)
      return {
        meterKey: e.meterKey!,
        cents: e.amountCents,
        refId,
        refLabel: dep?.name ?? null,
        occurredAt: e.createdAt,
      }
    })
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
}

/** Resolve an item ref to a human label for the export; deleted rows fall
 *  back to the bare id (same re-resolve-at-export semantics as the backend). */
function refLabel(ctx: Ctx, orgId: string, kind: string, refId: string): string {
  if (kind === 'endpoint') {
    const d = ctx.db.deployments.find((x) => x.id === refId && x.orgId === orgId)
    return d ? `${d.name} (${d.id})` : refId
  }
  if (kind === 'report') {
    const r = ctx.db.evalRuns.find((x) => x.id === refId && x.orgId === orgId)
    return r ? `eval run ${r.id}` : refId
  }
  const v = ctx.db.versions.find((x) => x.id === refId && x.orgId === orgId)
  if (!v) return refId
  const m = ctx.db.models.find((x) => x.id === v.modelId)
  return `${m?.name ?? 'model'} v${v.versionNumber} (${v.id})`
}

export const mlopsProjectRoutes: Route[] = [
  {
    method: 'POST',
    pattern: '/projects',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['name'])) return
      const name = String(b.name).trim()
      if (!name) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'name is required')
        return
      }
      const now = isoNow(ctx.db.now)
      const project: ProjectRow = {
        id: newId('prj'),
        orgId: org.orgId,
        name,
        clientLabel: typeof b.clientLabel === 'string' && b.clientLabel.trim() ? b.clientLabel.trim() : null,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      }
      ctx.db.projects.push(project)
      ok(ctx, 201, { project })
    },
  },
  {
    method: 'GET',
    pattern: '/projects',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const projects = ctx.db.projects
        .filter((p) => p.orgId === org.orgId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      ok(ctx, 200, { projects, total: projects.length })
    },
  },
  {
    method: 'GET',
    pattern: '/projects/:projectId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const project = ctx.db.projects.find((p) => p.id === ctx.params.projectId && p.orgId === org.orgId)
      if (!project) return void notFoundInOrg(ctx, 'projects.PROJECT_NOT_FOUND', 'Project')
      ok(ctx, 200, { project })
    },
  },
  {
    method: 'PATCH',
    pattern: '/projects/:projectId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const project = ctx.db.projects.find((p) => p.id === ctx.params.projectId && p.orgId === org.orgId)
      if (!project) return void notFoundInOrg(ctx, 'projects.PROJECT_NOT_FOUND', 'Project')
      const b = bodyObject(ctx)
      if (b.name !== undefined) {
        const name = String(b.name).trim()
        if (!name) {
          fail(ctx, 400, 'core.INVALID_ARGUMENT', 'name must be non-empty')
          return
        }
        project.name = name
      }
      if (b.clientLabel !== undefined) {
        project.clientLabel = typeof b.clientLabel === 'string' && b.clientLabel.trim() ? b.clientLabel.trim() : null
      }
      if (b.status !== undefined) {
        if (b.status !== 'archived') {
          fail(ctx, 400, 'core.INVALID_ARGUMENT', 'status only moves active → archived')
          return
        }
        project.status = 'archived'
      }
      project.updatedAt = isoNow(ctx.db.now)
      ok(ctx, 200, { project })
    },
  },
  {
    // Usage rollup — the settlement-ledger view. Mirror of sumProjectSpend:
    // reads DEBIT entries by meterKey×projectId (storage never lands here).
    // The mock materializes the same ledger the real settlement writes —
    // lazy-mints the metered debits (inference lines / completed training /
    // completed eval) with deterministic idempotency keys, while the prepaid
    // reserved draw is written at purchase in registry/deployments.
    method: 'GET',
    pattern: '/projects/:projectId/usage',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const project = ctx.db.projects.find((p) => p.id === ctx.params.projectId && p.orgId === org.orgId)
      if (!project) return void notFoundInOrg(ctx, 'projects.PROJECT_NOT_FOUND', 'Project')
      mintProjectDebits(ctx, org.orgId, project.id)
      const debits = ctx.db.contractBalanceEntries.filter(
        (e) => e.orgId === org.orgId && e.direction === 'debit' && e.projectId === project.id,
      )
      const sum = (meter: string) => debits.filter((e) => e.meterKey === meter).reduce((s, e) => s + e.amountCents, 0)
      const usage = {
        inferenceCents: sum('inference_gpu_seconds'),
        trainingCents: sum('training_gpu_seconds'),
        evalCents: sum('eval_gpu_seconds'),
        reservedCents: sum('reserved_endpoint'),
      }
      ok(ctx, 200, { usage: { ...usage, totalCents: usage.inferenceCents + usage.trainingCents + usage.evalCents + usage.reservedCents } })
    },
  },
  {
    // gh #199 slice B1 — row-level charge lines behind the rollup. The mock's
    // minted keys carry the ref (`proj-usage:{meter}:{refId}`,
    // `reserved-purchase:{dep}`), so refId resolves MORE often than the real
    // backend's hashed `reserved-endpoint:{digest}` purchase key — a cosmetic
    // divergence noted in mock/README; footing/labels/categories are exact.
    method: 'GET',
    pattern: '/projects/:projectId/usage/lines',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const project = ctx.db.projects.find((p) => p.id === ctx.params.projectId && p.orgId === org.orgId)
      if (!project) return void notFoundInOrg(ctx, 'projects.PROJECT_NOT_FOUND', 'Project')
      ok(ctx, 200, { lines: spendLines(ctx, org.orgId, project.id) })
    },
  },
  {
    // The white-label reconciliation markdown — same construction rule as the
    // delivery export (no orgId; what the studio hands its client).
    method: 'GET',
    pattern: '/projects/:projectId/statement',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const project = ctx.db.projects.find((p) => p.id === ctx.params.projectId && p.orgId === org.orgId)
      if (!project) return void notFoundInOrg(ctx, 'projects.PROJECT_NOT_FOUND', 'Project')
      const lines = spendLines(ctx, org.orgId, project.id)
      const CATEGORY: Record<string, string> = {
        inference_gpu_seconds: 'Inference',
        training_gpu_seconds: 'Training',
        eval_gpu_seconds: 'Evaluation',
        reserved_endpoint: 'Reserved endpoint',
      }
      const yuan = (c: number) => `¥${(c / 100).toFixed(2)}`
      const totals = new Map<string, number>()
      for (const l of lines) totals.set(l.meterKey, (totals.get(l.meterKey) ?? 0) + l.cents)
      const doc = [
        `# Project statement — ${project.name}`,
        '',
        project.clientLabel ? `_Client: ${project.clientLabel}_` : '',
        `_Generated ${isoNow(ctx.db.now)}_`,
        '',
        '## Summary',
        '',
        '| Category | Amount |',
        '|---|---:|',
        ...Object.entries(CATEGORY)
          .filter(([m]) => (totals.get(m) ?? 0) > 0)
          .map(([m, label]) => `| ${label} | ${yuan(totals.get(m) ?? 0)} |`),
        `| **Total** | **${yuan([...totals.values()].reduce((a, b) => a + b, 0))}** |`,
        '',
        '## Line items',
        '',
        '| Time | Category | Item | Amount |',
        '|---|---|---|---:|',
        ...lines.map(
          (l) => `| ${l.occurredAt} | ${CATEGORY[l.meterKey] ?? l.meterKey} | ${l.refLabel ?? (l.refId === null ? '—' : `\`${l.refId}\``)} | ${yuan(l.cents)} |`,
        ),
        '',
        '---',
        '',
      ]
      ctx.res.statusCode = 200
      ctx.res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
      ctx.res.setHeader('Content-Disposition', `attachment; filename="statement-${project.id}.md"`)
      ctx.res.end(doc.join('\n'))
    },
  },
  {
    method: 'POST',
    pattern: '/projects/:projectId/deliveries',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const project = ctx.db.projects.find((p) => p.id === ctx.params.projectId && p.orgId === org.orgId)
      if (!project) return void notFoundInOrg(ctx, 'projects.PROJECT_NOT_FOUND', 'Project')
      if (project.status === 'archived') {
        fail(ctx, 409, 'projects.PROJECT_ARCHIVED', `Project '${project.name}' is archived`)
        return
      }
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['title', 'items'])) return
      const title = String(b.title).trim()
      const rawItems = Array.isArray(b.items) ? b.items : []
      if (!title || rawItems.length === 0) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'title and at least one item are required')
        return
      }
      // Resolve every ref; an entity stamped to a DIFFERENT project refuses.
      const items: { kind: 'endpoint' | 'report' | 'version' | 'adapter'; refId: string }[] = []
      for (const raw of rawItems) {
        const it = raw as { kind?: unknown; refId?: unknown }
        const kind = String(it.kind)
        const refId = String(it.refId ?? '')
        if (!['endpoint', 'report', 'version', 'adapter'].includes(kind) || !refId) {
          fail(ctx, 400, 'projects.DELIVERY_ITEM_INVALID', `Bad item ${JSON.stringify(it)}`)
          return
        }
        let attributed: string | null | undefined
        let found = false
        if (kind === 'endpoint') {
          const d = ctx.db.deployments.find((x) => x.id === refId && x.orgId === org.orgId)
          found = !!d
          attributed = d?.projectId
        } else if (kind === 'report') {
          const r = ctx.db.evalRuns.find((x) => x.id === refId && x.orgId === org.orgId)
          found = !!r
          attributed = r?.projectId
        } else {
          const v = ctx.db.versions.find((x) => x.id === refId && x.orgId === org.orgId)
          found = !!v
          if (kind === 'adapter' && v && v.lineageType !== 'fine_tune') {
            fail(ctx, 400, 'projects.DELIVERY_ITEM_INVALID', `Version '${refId}' is not a fine_tune adapter`)
            return
          }
          attributed = undefined // versions carry no project attribution themselves
        }
        if (!found) {
          fail(ctx, 400, 'projects.DELIVERY_ITEM_INVALID', `${kind} ref '${refId}' does not resolve in this org`)
          return
        }
        if (attributed != null && attributed !== project.id) {
          fail(ctx, 400, 'projects.DELIVERY_ITEM_INVALID', `${kind} '${refId}' is attributed to a different project`)
          return
        }
        items.push({ kind: kind as 'endpoint' | 'report' | 'version' | 'adapter', refId })
      }
      const delivery = {
        id: newId('dlv'),
        orgId: org.orgId,
        projectId: project.id,
        title,
        items,
        createdBy: ctx.user?.id ?? 'usr_mock',
        createdAt: isoNow(ctx.db.now),
      }
      ctx.db.projectDeliveries.push(delivery)
      ok(ctx, 201, { delivery })
    },
  },
  {
    method: 'GET',
    pattern: '/projects/:projectId/deliveries',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const project = ctx.db.projects.find((p) => p.id === ctx.params.projectId && p.orgId === org.orgId)
      if (!project) return void notFoundInOrg(ctx, 'projects.PROJECT_NOT_FOUND', 'Project')
      const deliveries = ctx.db.projectDeliveries
        .filter((d) => d.projectId === project.id && d.orgId === org.orgId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      ok(ctx, 200, { deliveries, total: deliveries.length })
    },
  },
  {
    method: 'GET',
    pattern: '/projects/:projectId/deliveries/:deliveryId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const delivery = ctx.db.projectDeliveries.find(
        (d) => d.id === ctx.params.deliveryId && d.projectId === ctx.params.projectId && d.orgId === org.orgId,
      )
      if (!delivery) return void notFoundInOrg(ctx, 'projects.DELIVERY_NOT_FOUND', 'Delivery')
      ok(ctx, 200, { delivery })
    },
  },
  {
    // White-label markdown handover — no orgId, no platform internals; the
    // doc the studio's end client reads.
    method: 'GET',
    pattern: '/projects/:projectId/deliveries/:deliveryId/export',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const project = ctx.db.projects.find((p) => p.id === ctx.params.projectId && p.orgId === org.orgId)
      if (!project) return void notFoundInOrg(ctx, 'projects.PROJECT_NOT_FOUND', 'Project')
      const delivery = ctx.db.projectDeliveries.find(
        (d) => d.id === ctx.params.deliveryId && d.projectId === project.id && d.orgId === org.orgId,
      )
      if (!delivery) return void notFoundInOrg(ctx, 'projects.DELIVERY_NOT_FOUND', 'Delivery')
      const KIND_LABEL: Record<string, string> = { endpoint: 'Dedicated endpoint', report: 'Evaluation report', version: 'Model version', adapter: 'Fine-tuned adapter' }
      const lines = [
        `# ${delivery.title}`,
        '',
        `Client: ${project.clientLabel ?? project.name}`,
        `Delivered: ${delivery.createdAt.slice(0, 10)}`,
        '',
        '## Items',
        '',
        ...delivery.items.map((it) => `- **${KIND_LABEL[it.kind] ?? it.kind}** — ${refLabel(ctx, org.orgId, it.kind, it.refId)}`),
        '',
      ]
      ctx.res.statusCode = 200
      ctx.res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
      ctx.res.end(lines.join('\n'))
    },
  },
]
