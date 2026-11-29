import type { DeploymentRow, InferenceBillingLineRow } from '../rows'
import type { SeedCtx } from './ctx'

export function seedBilling(ctx: SeedCtx): void {
  const { db, t, iso } = ctx
  const hours = 7 * 24
  for (let i = hours; i >= 0; i--) {
    const start = t - i * 3600_000
    const wave = Math.sin((i % 24) / 24 * Math.PI * 2)
    const qty = Math.round(4200 + 2600 * wave + (i % 5) * 130)
    db.usage.push({
      periodStart: new Date(start).toISOString(),
      periodEnd: new Date(start + 3600_000).toISOString(),
      qty,
      costCny: Number(((qty / 1000) * 0.02).toFixed(4)),
    })
  }

  const storageOrgId = '11111111-1111-4111-8111-111111111111'
  for (let i = hours; i >= 0; i--) {
    const start = t - i * 3600_000
    const gbHours = Number((48 + (i % 7) * 2.5).toFixed(2))
    db.storageUsage.push({
      id: `sto_${String(i).padStart(4, '0')}`,
      orgId: storageOrgId,
      periodStart: new Date(start).toISOString(),
      storageBytes: Math.round(gbHours * 1024 ** 3),
      chargeCny: Number((gbHours * 0.0005).toFixed(6)),
      createdAt: new Date(start).toISOString(),
    })
  }
  let lineSeq = 0
  const pushLine = (row: Omit<InferenceBillingLineRow, 'id'>) => {
    lineSeq += 1
    db.billingLines.push({ id: `line_${String(lineSeq).padStart(6, '0')}`, ...row })
  }
  const rateFor = (gpuType: string) => db.gpuTypes.find((g) => g.id === gpuType)?.pricePerSecondCny ?? 0.0061
  const pushRequestLine = (dep: DeploymentRow, at: number, seedN: number) => {
    const rate = rateFor(dep.gpuType)
    const forward = 4 + (seedN % 9)
    const billed = Math.max(10, Math.ceil(forward)) * dep.gpuCount
    pushLine({
      orgId: dep.orgId,
      kind: 'request',
      deploymentId: dep.id,
      requestId: `req_${dep.id.slice(4, 16)}_${String(seedN).padStart(4, '0')}`,
      cycleId: null,
      gpuType: dep.gpuType,
      gpuCount: dep.gpuCount,
      billedGpuSeconds: billed,
      costCny: Number((billed * rate).toFixed(4)),
      isColdStart: seedN % 17 === 0,
      forwardPassSeconds: forward,
      coldStartSeconds: null,
      activeSeconds: null,
      idleSeconds: null,
      grantSources: [],
      billedAt: iso(at),
    })
  }
  const pushCycleLine = (dep: DeploymentRow, at: number, cold: number, idle: number) => {
    const rate = rateFor(dep.gpuType)
    const billed = Math.round((cold + idle) * dep.gpuCount * 100) / 100
    pushLine({
      orgId: dep.orgId,
      kind: 'occupancy_cycle',
      deploymentId: dep.id,
      requestId: null,
      cycleId: `cyc_${dep.id.slice(4, 16)}_${Math.floor(at / 3600_000)}`,
      gpuType: dep.gpuType,
      gpuCount: dep.gpuCount,
      billedGpuSeconds: billed,
      costCny: Number((billed * rate).toFixed(4)),
      isColdStart: cold > 0,
      forwardPassSeconds: null,
      coldStartSeconds: cold,
      activeSeconds: 300,
      idleSeconds: idle,
      grantSources: [],
      billedAt: iso(at),
    })
  }
  const qwenDep = db.deployments.find((d) => d.id === 'dep_qwentest0000000000000')!
  const coldDep = db.deployments.find((d) => d.id === 'dep_llamacold000000000000')!
  const failDep = db.deployments.find((d) => d.id === 'dep_faileddemo00000000000')!
  for (let h = 168; h >= 0; h--) {
    const at = t - h * 3600_000 + 45_000
    if (h % 2 === 0) pushRequestLine(qwenDep, at, h)
    if (h % 24 === 0) pushCycleLine(qwenDep, at + 120_000, h === 168 ? 240 : 0, 600)
    if (h > 36 && h % 3 === 0) pushRequestLine(coldDep, at, h * 3)
    if (h > 36 && h % 24 === 0) pushCycleLine(coldDep, at + 60_000, 0, 300)
    if (h <= 48 && h > 24 && h % 4 === 0) pushRequestLine(failDep, at, h * 5)
  }
  const firstLine = db.billingLines[0]!
  firstLine.grantSources = [{ reason: 'ops', cents: Math.round(firstLine.costCny * 100) }]

  db.trades.push(
    {
      outTradeNo: '2026090922001485701414001',
      orgId: '11111111-1111-4111-8111-111111111111',
      userId: 'usr_test000000000000000000',
      status: 'confirmed',
      amountCents: 9900,
      createdAt: iso(t - 2 * 864e5),
    },
    {
      outTradeNo: '2026090922001485701414002',
      orgId: '11111111-1111-4111-8111-111111111111',
      userId: 'usr_test000000000000000000',
      status: 'pending',
      amountCents: 9900,
      createdAt: iso(t - 3600_000),
    },
    {
      outTradeNo: '2026090922001485701414003',
      orgId: '11111111-1111-4111-8111-111111111111',
      userId: 'usr_test000000000000000000',
      status: 'confirmed',
      amountCents: 9900,
      createdAt: iso(t - 5 * 864e5),
    },
  )
  db.invoices.push({
    id: 'inv_requested000000000000',
    orgId: '11111111-1111-4111-8111-111111111111',
    userId: 'usr_test000000000000000000',
    outTradeNo: '2026090922001485701414003',
    titleType: 'company',
    title: '杭州某某科技有限公司',
    taxId: '91330106MA2H1ABC7X',
    amountCents: null,
    invoiceNumber: null,
    status: 'requested',
    createdAt: iso(t - 864e5),
    updatedAt: iso(t - 864e5),
    issuedAt: null,
  })
}
