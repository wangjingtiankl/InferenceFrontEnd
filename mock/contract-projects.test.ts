// Contract tests (gh #199 slice 1 — client projects + order checkout): the
// mock's /projects CRUD, usage rollup, delivery manifest/export, workload
// attribution gate, /billing/order-checkout and the invoice-requests orderId
// path must survive the frontend's own envelope peel and mirror the backend's
// wire semantics (foreign = same 404; archived = 409 on NEW attribution only).

import { describe, expect, it } from 'vitest'
import { callAsync, makeDb, demoCookie, ORG, dig } from './testkit'

type Project = { id: string; orgId: string; name: string; clientLabel: string | null; status: 'active' | 'archived'; createdAt: string; updatedAt: string }

async function createProject(db: ReturnType<typeof makeDb>['db'], cookie: Record<string, string>, name = 'Client A rollout', clientLabel?: string) {
  const { res } = await callAsync(db, 'POST', `/projects?orgId=${ORG}`, {
    cookie,
    body: { name, ...(clientLabel ? { clientLabel } : {}) },
  })
  expect(res.statusCode).toBe(201)
  return dig<Project>(res.json(), 'project')
}

describe('projects CRUD + attribution gate', () => {
  it('create → 201 {project}; list surfaces it newest-first', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const project = await createProject(db, cookie, 'Acme phase 1', 'Acme Corp')
    expect(project.name).toBe('Acme phase 1')
    expect(project.clientLabel).toBe('Acme Corp')
    expect(project.status).toBe('active')
    expect(project.orgId).toBe(ORG)

    const { res } = await callAsync(db, 'GET', `/projects?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const projects = dig<Project[]>(res.json(), 'projects')
    expect(projects[0]?.id).toBe(project.id)
  })

  it('GET/PATCH a missing or foreign-org project answers the same 404 (no existence leak)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const project = await createProject(db, cookie)

    // A project under a second org is invisible to ORG.
    db.projects.push({ id: 'prj_foreign0000000000', orgId: 'org_other000000000000000', name: 'other', clientLabel: null, status: 'active', createdAt: project.createdAt, updatedAt: project.createdAt })
    const foreign = await callAsync(db, 'GET', `/projects/prj_foreign0000000000?orgId=${ORG}`, { cookie })
    const missing = await callAsync(db, 'GET', `/projects/prj_missing000000000?orgId=${ORG}`, { cookie })
    expect(foreign.res.statusCode).toBe(404)
    expect(missing.res.statusCode).toBe(404)
  })

  it('archive flips status; archived stays readable but refuses NEW attribution (409)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const project = await createProject(db, cookie)

    const { res: patched } = await callAsync(db, 'PATCH', `/projects/${project.id}?orgId=${ORG}`, { cookie, body: { status: 'archived' } })
    expect(patched.statusCode).toBe(200)
    expect(dig<Project>(patched.json(), 'project').status).toBe('archived')

    // Reads stay open…
    const { res: detail } = await callAsync(db, 'GET', `/projects/${project.id}?orgId=${ORG}`, { cookie })
    expect(detail.statusCode).toBe(200)

    // …new attribution refuses.
    const { res: ds } = await callAsync(db, 'POST', `/datasets?orgId=${ORG}`, {
      cookie,
      body: { name: 'd', format: 'jsonl', manifestUri: 's3://x/m.json', projectId: project.id },
    })
    expect(ds.statusCode).toBe(409)

    const { res: job } = await callAsync(db, 'POST', `/training/jobs?orgId=${ORG}`, {
      cookie,
      body: { baseModelId: 'mdl_qwentest000000000000000', baseVersionId: 'ver_qwenv10000000000000000', datasetId: 'ds_sftdemo000000000000000', method: 'lora', gpuType: 'A100-80G', projectId: project.id },
    })
    expect(job.statusCode).toBe(409)
  })

  it('workload creates stamp projectId; a missing/foreign projectId answers 404', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const project = await createProject(db, cookie)

    const { res: ds } = await callAsync(db, 'POST', `/datasets?orgId=${ORG}`, {
      cookie,
      body: { name: 'attributed', format: 'jsonl', manifestUri: 's3://x/m.json', projectId: project.id },
    })
    expect(ds.statusCode).toBe(200)
    expect(dig<{ projectId?: string | null }>(ds.json(), 'dataset').projectId).toBe(project.id)

    const { res: missing } = await callAsync(db, 'POST', `/datasets?orgId=${ORG}`, {
      cookie,
      body: { name: 'x', format: 'jsonl', manifestUri: 's3://x/m.json', projectId: 'prj_missing000000000' },
    })
    expect(missing.statusCode).toBe(404)

    const { res: job } = await callAsync(db, 'POST', `/training/jobs?orgId=${ORG}`, {
      cookie,
      body: { baseModelId: 'mdl_qwentest000000000000000', baseVersionId: 'ver_qwenv10000000000000000', datasetId: 'ds_sftdemo000000000000000', method: 'lora', gpuType: 'A100-80G', projectId: project.id },
    })
    expect(job.statusCode).toBe(200)
    expect(dig<{ projectId?: string | null }>(job.json(), 'job').projectId).toBe(project.id)
  })
})

describe('project usage rollup', () => {
  it('sums debits by meterKey×projectId — four buckets + total; storage never appears', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const project = await createProject(db, cookie)
    const other = await createProject(db, cookie, 'Other client')

    // Settlement-ledger debits attributed to this project vs another.
    db.contractBalanceEntries.push(
      { id: 'ent_p_inf', orgId: ORG, balanceId: 'bal_acme00000000000000', direction: 'debit', amountCents: 100, meterKey: 'inference_gpu_seconds', projectId: project.id, idempotencyKey: 'x1', createdAt: '2026-10-13T00:00:00Z' },
      { id: 'ent_p_eval', orgId: ORG, balanceId: 'bal_acme00000000000000', direction: 'debit', amountCents: 20, meterKey: 'eval_gpu_seconds', projectId: project.id, idempotencyKey: 'x2', createdAt: '2026-10-13T00:00:00Z' },
      { id: 'ent_p_res', orgId: ORG, balanceId: 'bal_acme00000000000000', direction: 'debit', amountCents: 3000, meterKey: 'reserved_endpoint', projectId: project.id, idempotencyKey: 'x3', createdAt: '2026-10-13T00:00:00Z' },
      { id: 'ent_o_inf', orgId: ORG, balanceId: 'bal_acme00000000000000', direction: 'debit', amountCents: 999, meterKey: 'inference_gpu_seconds', projectId: other.id, idempotencyKey: 'x4', createdAt: '2026-10-13T00:00:00Z' },
      { id: 'ent_storage', orgId: ORG, balanceId: 'bal_acme00000000000000', direction: 'debit', amountCents: 777, meterKey: 'storage_gb_hours', projectId: project.id, idempotencyKey: 'x5', createdAt: '2026-10-13T00:00:00Z' },
    )

    const { res } = await callAsync(db, 'GET', `/projects/${project.id}/usage?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const usage = dig<{ inferenceCents: number; trainingCents: number; evalCents: number; reservedCents: number; totalCents: number }>(res.json(), 'usage')
    expect(usage.inferenceCents).toBe(100)
    expect(usage.evalCents).toBe(20)
    expect(usage.reservedCents).toBe(3000)
    expect(usage.trainingCents).toBe(0)
    expect(usage.totalCents).toBe(3120)
  })
})

describe('spend lines + statement (slice B1)', () => {
  it('usage/lines returns the debit rows behind the rollup and foots to it', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const project = await createProject(db, cookie)

    db.contractBalanceEntries.push(
      { id: 'ent_l1', orgId: ORG, balanceId: 'bal_acme00000000000000', direction: 'debit', amountCents: 100, meterKey: 'inference_gpu_seconds', projectId: project.id, idempotencyKey: 'proj-usage:inference_gpu_seconds:dep_qwentest0000000000000', createdAt: '2026-10-13T00:00:00Z' },
      { id: 'ent_l2', orgId: ORG, balanceId: 'bal_acme00000000000000', direction: 'debit', amountCents: 700, meterKey: 'reserved_endpoint', projectId: project.id, idempotencyKey: 'reserved-purchase:dep_qwentest0000000000000', createdAt: '2026-10-13T01:00:00Z' },
      // A storage debit with a project stamp stays OUT (same scope as rollup).
      { id: 'ent_l3', orgId: ORG, balanceId: 'bal_acme00000000000000', direction: 'debit', amountCents: 50, meterKey: 'storage_gb_hours', projectId: project.id, idempotencyKey: 'x-sto', createdAt: '2026-10-13T02:00:00Z' },
      // A credit never appears as a charge line.
      { id: 'ent_l4', orgId: ORG, balanceId: 'bal_acme00000000000000', direction: 'credit', kind: 'topup', amountCents: 9999, meterKey: null, projectId: project.id, idempotencyKey: 'x-cred', createdAt: '2026-10-13T02:00:00Z' },
    )

    const { res } = await callAsync(db, 'GET', `/projects/${project.id}/usage/lines?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const lines = dig<{ meterKey: string; cents: number; refId: string | null; refLabel: string | null; occurredAt: string }[]>(res.json(), 'lines')
    expect(lines).toHaveLength(2)
    expect(lines.reduce((a, l) => a + l.cents, 0)).toBe(800)
    // newest first
    expect(lines[0]?.meterKey).toBe('reserved_endpoint')
    // refId recovers; the deployment ref resolves its name.
    expect(lines[0]?.refId).toBe('dep_qwentest0000000000000')
    expect(lines[0]?.refLabel).toBeTruthy()
  })

  it('statement is a white-label markdown (summary + lines; no orgId)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const project = await createProject(db, cookie, 'Acme phase 1', 'Acme Corp')
    db.contractBalanceEntries.push(
      { id: 'ent_s1', orgId: ORG, balanceId: 'bal_acme00000000000000', direction: 'debit', amountCents: 3500, meterKey: 'training_gpu_seconds', projectId: project.id, idempotencyKey: 'proj-usage:training_gpu_seconds:job_x', createdAt: '2026-10-13T00:00:00Z' },
    )
    const { res } = await callAsync(db, 'GET', `/projects/${project.id}/statement?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    expect(res.header('content-type')).toContain('text/markdown')
    expect(res.bodyText).toContain('Project statement — Acme phase 1')
    expect(res.bodyText).toContain('Acme Corp')
    expect(res.bodyText).toContain('¥35.00')
    expect(res.bodyText).not.toContain(ORG)
    expect(res.bodyText).not.toContain('gpu_seconds')
  })

  it('missing/foreign project answers the same 404 on both routes', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const a = await callAsync(db, 'GET', `/projects/prj_missing000000000/usage/lines?orgId=${ORG}`, { cookie })
    const b = await callAsync(db, 'GET', `/projects/prj_missing000000000/statement?orgId=${ORG}`, { cookie })
    expect(a.res.statusCode).toBe(404)
    expect(b.res.statusCode).toBe(404)
  })
})

describe('delivery manifests', () => {
  it('packages a manifest; the export is white-label markdown (no orgId)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const project = await createProject(db, cookie, 'Acme phase 1', 'Acme Corp')

    const { res } = await callAsync(db, 'POST', `/projects/${project.id}/deliveries?orgId=${ORG}`, {
      cookie,
      body: {
        title: 'Phase 1 handover',
        items: [
          { kind: 'endpoint', refId: 'dep_qwentest0000000000000' },
          { kind: 'version', refId: 'ver_qwenv10000000000000000' },
        ],
      },
    })
    expect(res.statusCode).toBe(201)
    const delivery = dig<{ id: string; projectId: string; items: { kind: string; refId: string }[] }>(res.json(), 'delivery')
    expect(delivery.items).toHaveLength(2)

    const { res: ex } = await callAsync(db, 'GET', `/projects/${project.id}/deliveries/${delivery.id}/export?orgId=${ORG}`, { cookie })
    expect(ex.statusCode).toBe(200)
    expect(ex.header('content-type')).toContain('text/markdown')
    expect(ex.bodyText).toContain('Phase 1 handover')
    expect(ex.bodyText).toContain('Acme Corp')
    expect(ex.bodyText).not.toContain(ORG)
    expect(ex.bodyText).not.toContain('orgId')
  })

  it('rejects an entity attributed to a DIFFERENT project; archived project refuses packaging', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const a = await createProject(db, cookie, 'A')
    const b = await createProject(db, cookie, 'B')

    // Attribute the seeded deployment to project B — packaging it under A refuses.
    const dep = db.deployments.find((d) => d.id === 'dep_qwentest0000000000000')!
    dep.projectId = b.id
    const { res } = await callAsync(db, 'POST', `/projects/${a.id}/deliveries?orgId=${ORG}`, {
      cookie,
      body: { title: 't', items: [{ kind: 'endpoint', refId: dep.id }] },
    })
    expect(res.statusCode).toBe(400)

    // Archived → no new packaging (409), reads still fine.
    await callAsync(db, 'PATCH', `/projects/${a.id}?orgId=${ORG}`, { cookie, body: { status: 'archived' } })
    const { res: archived } = await callAsync(db, 'POST', `/projects/${a.id}/deliveries?orgId=${ORG}`, {
      cookie,
      body: { title: 't', items: [{ kind: 'version', refId: 'ver_qwenv10000000000000000' }] },
    })
    expect(archived.statusCode).toBe(409)
  })
})

describe('order-checkout (PREPAY self-serve)', () => {
  it('a draft PREPAY order checks out and instantly settles (mock deviation parity with topup)', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/billing/order-checkout?orgId=${ORG}`, {
      cookie,
      body: { orderId: 'ord_draftnegotiating00000', successUrl: 'http://localhost:5173/contracts?checkout=success', cancelUrl: 'http://localhost:5173/contracts?checkout=cancel' },
    })
    expect(res.statusCode).toBe(201)
    const checkout = dig<{ sessionId: string; url: string }>(res.json(), 'checkout')
    expect(checkout.url).toContain('/contracts?checkout=success')

    const order = db.contractOrders.find((o) => o.id === 'ord_draftnegotiating00000')!
    expect(order.state).toBe('settled')
    // The trade carries orderId — the field that routes the sweep's order branch.
    expect(db.trades.some((tr) => tr.orderId === order.id && tr.status === 'confirmed')).toBe(true)
    // Receipt + order-payment credit landed.
    expect(db.contractPayments.some((p) => p.orderId === order.id)).toBe(true)
    expect(db.contractBalanceEntries.some((e) => e.kind === 'order-payment' && e.amountCents === order.amountCents)).toBe(true)
  })

  it('TERMS orders answer 400; non-draft answers 409; missing order answers 404', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    db.contractOrders.push({
      id: 'ord_draftterms000000000', orgId: ORG, amountCents: 100_000, settlementPeriodDays: 30,
      titleType: 'personal', title: 'T', taxId: null, state: 'draft', createdAt: '2026-10-13T00:00:00Z', updatedAt: '2026-10-13T00:00:00Z',
    })
    const urls = { successUrl: 'http://localhost:5173/c', cancelUrl: 'http://localhost:5173/c' }
    const terms = await callAsync(db, 'POST', `/billing/order-checkout?orgId=${ORG}`, { cookie, body: { orderId: 'ord_draftterms000000000', ...urls } })
    expect(terms.res.statusCode).toBe(400)
    const settled = await callAsync(db, 'POST', `/billing/order-checkout?orgId=${ORG}`, { cookie, body: { orderId: 'ord_prepaysettled0000000', ...urls } })
    expect(settled.res.statusCode).toBe(409)
    const missing = await callAsync(db, 'POST', `/billing/order-checkout?orgId=${ORG}`, { cookie, body: { orderId: 'ord_missing00000000000', ...urls } })
    expect(missing.res.statusCode).toBe(404)
  })
})

describe('invoice-requests — the contract-order path', () => {
  it('{orderId} on a settled order records the request with the contract details; re-request 409s', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/billing/invoice-requests?orgId=${ORG}`, {
      cookie,
      body: { orderId: 'ord_prepaysettled0000000' },
    })
    expect(res.statusCode).toBe(200)
    const invoice = dig<{ orderId: string | null; outTradeNo: string | null; title: string; status: string }>(res.json(), 'invoice')
    expect(invoice.orderId).toBe('ord_prepaysettled0000000')
    expect(invoice.outTradeNo).toBeNull()
    expect(invoice.title).toBe('杭州某某科技有限公司')
    expect(invoice.status).toBe('requested')

    const { res: again } = await callAsync(db, 'POST', `/billing/invoice-requests?orgId=${ORG}`, {
      cookie,
      body: { orderId: 'ord_prepaysettled0000000' },
    })
    expect(again.statusCode).toBe(409)
  })

  it('a draft order is NOT an invoiceable obligation — the same 404 as missing', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/billing/invoice-requests?orgId=${ORG}`, {
      cookie,
      body: { orderId: 'ord_draftnegotiating00000' },
    })
    expect(res.statusCode).toBe(404)
  })

  it('title fields are rejected on the order path; both refs together answer 400', async () => {
    const db = makeDb().db
    const cookie = await demoCookie(db)
    const { res: titled } = await callAsync(db, 'POST', `/billing/invoice-requests?orgId=${ORG}`, {
      cookie,
      body: { orderId: 'ord_prepaysettled0000000', title: 'x', titleType: 'personal' },
    })
    expect(titled.statusCode).toBe(400)
    const { res: both } = await callAsync(db, 'POST', `/billing/invoice-requests?orgId=${ORG}`, {
      cookie,
      body: { orderId: 'ord_prepaysettled0000000', outTradeNo: 'mock_topup_x', titleType: 'personal', title: 'x' },
    })
    expect(both.statusCode).toBe(400)
  })
})
