import { describe, expect, it } from 'vitest'
import { tick, buildEvalReport } from './machines'
import { callAsync, makeDb, demoCookie, ORG } from './testkit'

const T0 = 1_700_000_000_000

describe('deployment state machine (§6.1)', () => {
  it('creating → provisioning → loading → ready on the mock timetable', async () => {
    const { db, setNow } = makeDb(T0)
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/deployments?orgId=${ORG}`, {
      cookie,
      body: { modelId: 'mdl_qwentest000000000000000', versionId: 'ver_qwenv10000000000000000', name: 'wizard-dep', gpuType: 'A100-80G', gpuCount: 1, orgId: ORG },
    })
    expect(res.statusCode).toBe(201)
    const id = (res.json() as { data: { deployment: { id: string; state: string } } }).data.deployment.id
    expect((res.json() as { data: { deployment: { state: string } } }).data.deployment.state).toBe('creating')

    setNow(T0 + 2000)
    tick(db, db.now())
    expect(db.deployments.find((d) => d.id === id)!.state).toBe('provisioning')

    setNow(T0 + 2000 + 3000)
    tick(db, db.now())
    expect(db.deployments.find((d) => d.id === id)!.state).toBe('loading')

    setNow(T0 + 2000 + 3000 + 3000)
    tick(db, db.now())
    const dep = db.deployments.find((d) => d.id === id)!
    expect(dep.state).toBe('ready')
    expect(dep.endpointUrl).toContain('https://')
  })

  it('DELETE hard-deletes the deployment row while recording its durable failure fact', async () => {
    const { db } = makeDb(T0)
    const cookie = await demoCookie(db)
    const del = await callAsync(db, 'DELETE', `/deployments/dep_qwentest0000000000000?orgId=${ORG}`, { cookie })
    expect(del.res.statusCode).toBe(200)
    expect(db.deployments.find((d) => d.id === 'dep_qwentest0000000000000')).toBeUndefined()
    const fact = db.deploymentFailureFacts.find((f) => f.deploymentId === 'dep_qwentest0000000000000')
    expect(fact).toBeDefined()
    expect(fact!.deletedAt).toEqual(expect.any(String))
  })

  it('pinned warming fixtures keep valid past stateChangedAt and stay observable across ticks without leaking pinState', async () => {
    const { db, setNow } = makeDb(T0)
    const cookie = await demoCookie(db)
    const warmDerived = db.deployments.find((d) => d.id === 'dep_warmdemo0000000000000')!
    const warmMeasured = db.deployments.find((d) => d.id === 'dep_warmmeasured000000')!

    expect(warmDerived.stateChangedAt).toBeLessThanOrEqual(T0)
    expect(warmDerived.stateChangedAt).toBeGreaterThanOrEqual(Date.parse(warmDerived.createdAt))
    expect(warmMeasured.stateChangedAt).toBeLessThanOrEqual(T0)
    expect(warmMeasured.stateChangedAt).toBeGreaterThanOrEqual(Date.parse(warmMeasured.createdAt))

    setNow(T0 + 864e5)
    tick(db, db.now())
    expect(warmDerived.state).toBe('provisioning')
    expect(warmMeasured.state).toBe('loading')
    expect(db.deployments.find((d) => d.id === 'dep_qwentest0000000000000')!.state).toBe('idle')

    const { res } = await callAsync(db, 'GET', `/deployments?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const wireRows = (res.json() as { data: { deployments: Record<string, unknown>[] } }).data.deployments
    const wireWarm = wireRows.find((d) => d.id === 'dep_warmdemo0000000000000')!
    expect(wireWarm).not.toHaveProperty('pinState')
  })
})

describe('training state machine (§6.2)', () => {
  it('queued → provisioning → initializing → running → … → completed with derived version', async () => {
    const { db, setNow } = makeDb(T0)
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/training/jobs?orgId=${ORG}`, {
      cookie,
      body: { orgId: ORG, baseModelId: 'mdl_qwentest000000000000000', baseVersionId: 'ver_qwenv10000000000000000', datasetId: 'ds_sftdemo000000000000000', method: 'lora' },
    })
    expect(res.statusCode).toBe(200)
    const job = (res.json() as { data: { job: { id: string; state: string } } }).data.job
    expect(job.state).toBe('queued')
    const id = job.id

    setNow(T0 + 3000); tick(db, db.now())
    expect(db.jobs.find((j) => j.id === id)!.state).toBe('provisioning')
    setNow(T0 + 6000); tick(db, db.now())
    expect(db.jobs.find((j) => j.id === id)!.state).toBe('initializing')
    setNow(T0 + 9000); tick(db, db.now())
    expect(db.jobs.find((j) => j.id === id)!.state).toBe('running')

    setNow(T0 + 9000 + 45_000); tick(db, db.now())
    expect(db.jobs.find((j) => j.id === id)!.state).toBe('checkpointing')
    setNow(T0 + 9000 + 45_000 + 2500); tick(db, db.now())
    expect(db.jobs.find((j) => j.id === id)!.state).toBe('finalizing')
    setNow(T0 + 9000 + 45_000 + 2500 + 3000); tick(db, db.now())
    const done = db.jobs.find((j) => j.id === id)!
    expect(done.state).toBe('completed')
    expect(done.outputVersionId).toBeTruthy()
    const derived = db.versions.find((v) => v.id === done.outputVersionId)!
    expect(derived.lineageType).toBe('fine_tune')
    expect(derived.lifecycleState).toBe('available')
  })

  it('cancel from running → cancelling → cancelled', async () => {
    const { db, setNow } = makeDb(T0)
    const cookie = await demoCookie(db)
    setNow(T0 + 60_000)
    tick(db, db.now())
    const seeded = db.jobs.find((j) => j.id === 'job_running00000000000000')!
    const { res } = await callAsync(db, 'POST', `/training/jobs/${seeded.id}/cancel?orgId=${ORG}`, { cookie, body: { orgId: ORG } })
    expect(res.statusCode).toBe(200)
    expect(seeded.state).toBe('cancelling')
    setNow(db.now() + 3000)
    tick(db, db.now())
    expect(seeded.state).toBe('cancelled')
  })

  it('resume: OOM job → 409 NON_RECOVERABLE_FAILURE; completed job → 409', async () => {
    const { db } = makeDb(T0)
    const cookie = await demoCookie(db)
    const oom = await callAsync(db, 'POST', `/training/jobs/job_failed000000000000000/resume?orgId=${ORG}`, { cookie, body: { orgId: ORG } })
    expect(oom.res.statusCode).toBe(409)
    expect((oom.res.json() as { error: { code: string } }).error.code).toBe('training-lifecycle.NON_RECOVERABLE_FAILURE')

    const done = await callAsync(db, 'POST', `/training/jobs/job_completed000000000000/resume?orgId=${ORG}`, { cookie, body: { orgId: ORG } })
    expect(done.res.statusCode).toBe(409)
  })

  it('failed non-OOM job resumes to initializing (resumeCount capped at 3)', async () => {
    const { db } = makeDb(T0)
    const cookie = await demoCookie(db)
    const job = db.jobs.find((j) => j.id === 'job_failed000000000000000')!
    job.oom = false
    const ok = await callAsync(db, 'POST', `/training/jobs/${job.id}/resume?orgId=${ORG}`, { cookie, body: { orgId: ORG } })
    expect(ok.res.statusCode).toBe(200)
    expect(job.state).toBe('initializing')
    expect(job.resumeCount).toBe(1)
  })
})

describe('version validation', () => {
  it('seeded validating version flips to available after 6s', () => {
    const { db, setNow } = makeDb(T0)
    const v = db.versions.find((x) => x.id === 'ver_qwenv20000000000000000')!
    expect(v.lifecycleState).toBe('validating')
    setNow(T0 + 6000)
    tick(db, db.now())
    expect(v.lifecycleState).toBe('available')
    expect(v.detectionResult).not.toBeNull()
  })

  it('eval report examples come from the uploaded dataset rows', () => {
    const { db } = makeDb(T0)
    db.blobContents.set('a'.repeat(64), [
      JSON.stringify({ input: '客户问：支持哪些付款方式？', output: '支持微信、支付宝与银行卡。' }),
      JSON.stringify({ input: '客户问：可以配送到港澳台吗？', output: '暂不支持在线下单。' }),
    ].join('\n'))
    db.datasets.push({
      id: 'ds-r11',
      orgId: ORG,
      name: 'eval-sample',
      format: 'jsonl',
      schema: { fields: {} },
      rowCount: 2,
      manifestUri: `blobs/${'a'.repeat(64)}`,
      projectId: null,
      deletedAt: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    })
    const report = buildEvalReport(db, {
      id: 'evr-r11',
      orgId: ORG,
      candidateVersionId: 'ver-cand',
      baseVersionId: 'ver-base',
      mode: 'paired',
      datasetId: 'ds-r11',
      state: 'completed',
      projectId: 'proj-r11',
      scorer: { type: 'contains', caseSensitive: false, trimWhitespace: true },
      resolutionTierId: null,
      quote: null,
      gpuType: 'A100-80G',
      examplesCount: 2,
      candidateSummary: null,
      baseSummary: null,
      chargedCny: null,
      reportUri: null,
      report: null,
      error: null,
      stateChangedAt: T0,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    })
    const inputs = report.candidate.examples.map((e) => e.input)
    expect(inputs).toEqual(['客户问：支持哪些付款方式？', '客户问：可以配送到港澳台吗？'])
    expect(report.base?.examples.map((e) => e.input)).toEqual(inputs)
    expect(report.comparison?.winner === 'candidate' || report.comparison?.winner === 'base' || report.comparison?.winner === 'tie').toBe(true)
  })

  it('deployment idle drift: ready → idle (10min) → scaling_down → scaled_to_zero', () => {
    const { db, setNow } = makeDb(T0)
    const dep = db.deployments.find((d) => d.id === 'dep_qwentest0000000000000')!
    dep.stateChangedAt = T0
    setNow(T0 + 600_000)
    tick(db, db.now())
    expect(dep.state).toBe('idle')
    setNow(T0 + 630_000)
    tick(db, db.now())
    expect(dep.state).toBe('scaling_down')
    setNow(T0 + 633_000)
    tick(db, db.now())
    expect(dep.state).toBe('scaled_to_zero')
  })
})
