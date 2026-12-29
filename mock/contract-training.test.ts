import { beforeEach, describe, expect, it } from 'vitest'
import { peelEnvelope } from '../src/lib/transport'
import { callAsync, makeDb, demoCookie, errorCode, ORG, dig } from './testkit'
import type { Db, TrainingJobRow } from './rows'

let db: Db
let cookie: Record<string, string>

beforeEach(async () => {
  db = makeDb().db
  cookie = await demoCookie(db)
})

const BASE = {
  baseModelId: 'mdl_qwentest000000000000000',
  baseVersionId: 'ver_qwenv10000000000000000',
  datasetId: 'ds_sftdemo000000000000000',
  method: 'lora',
}

const MACHINE_KEYS = ['gpuType', 'gpuCount', 'gpuRequirements', 'gpuSeconds', 'cardType', 'cardCount']

function expectNoMachine(row: Record<string, unknown>, where: string): void {
  for (const key of MACHINE_KEYS) {
    expect(Object.prototype.hasOwnProperty.call(row, key), `${where} must not name ${key}`).toBe(false)
  }
}

function code(res: { json(): unknown }): string {
  return (res.json() as { error: { code: string } }).error.code
}

describe('training face (ADR-0558 §the training face)', () => {
  it('a method outside the ADR-0557 scope → 400 training-lifecycle.METHOD_OUT_OF_SCOPE', async () => {
    const { res } = await callAsync(db, 'POST', `/training/jobs?orgId=${ORG}`, {
      cookie,
      body: { ...BASE, method: 'full_ft' },
    })
    expect(res.statusCode).toBe(400)
    expect(code(res)).toBe('training-lifecycle.METHOD_OUT_OF_SCOPE')
  })

  it('submit names the job, answers no card, and ignores a card in the body', async () => {
    const { res } = await callAsync(db, 'POST', `/training/jobs?orgId=${ORG}`, {
      cookie,
      body: { ...BASE, gpuType: 'A100-80G', gpuCount: 4 },
    })
    expect(res.statusCode).toBe(200)

    const job = peelEnvelope<Record<string, unknown>>(res.json()).job as Record<string, unknown>
    expectNoMachine(job, 'the submitted job')
    expect(job['method']).toBe('lora')

    const row = db.jobs.find((j) => j.id === job['id'])!
    expect(row.gpuType).not.toBe('A100-80G')
    expect(row.gpuCount).toBe(1)
  })

  it('list and detail name no card', async () => {
    const created = await callAsync(db, 'POST', `/training/jobs?orgId=${ORG}`, { cookie, body: BASE })
    const jobId = dig<{ id: string }>(created.res.json(), 'job').id

    const list = await callAsync(db, 'GET', `/training/jobs?orgId=${ORG}`, { cookie })
    expect(list.res.statusCode).toBe(200)
    const jobs = peelEnvelope<{ jobs: Record<string, unknown>[] }>(list.res.json()).jobs
    expect(jobs.length).toBeGreaterThan(0)
    for (const row of jobs) expectNoMachine(row, 'a listed job')

    const detail = await callAsync(db, 'GET', `/training/jobs/${jobId}?orgId=${ORG}`, { cookie })
    expect(detail.res.statusCode).toBe(200)
    expectNoMachine(dig<Record<string, unknown>>(detail.res.json(), 'job'), 'the job detail')
  })

  it('the training progress read names no card', async () => {
    const created = await callAsync(db, 'POST', `/training/jobs?orgId=${ORG}`, { cookie, body: BASE })
    const jobId = dig<{ id: string }>(created.res.json(), 'job').id

    const { res } = await callAsync(db, 'GET', `/observability/training/${jobId}?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const progress = peelEnvelope<Record<string, unknown>>(res.json())
    expectNoMachine(progress, 'the training progress')
  })

  it('the quote preview locks the same price the submitted job carries, and names no card', async () => {
    const { res } = await callAsync(db, 'POST', `/training/quote?orgId=${ORG}`, { cookie, body: BASE })
    expect(res.statusCode).toBe(200)
    const quote = peelEnvelope<{ quote: Record<string, unknown> }>(res.json()).quote
    expectNoMachine(quote, 'the quote')
    expect(quote['priceProvenance']).toBe('quote')
    expect(quote['chargedOn']).toBe('job_completion')
    expect(typeof quote['priceCents']).toBe('number')

    const created = await callAsync(db, 'POST', `/training/jobs?orgId=${ORG}`, { cookie, body: BASE })
    expect(created.res.statusCode).toBe(200)
    const job = peelEnvelope<Record<string, unknown>>(created.res.json()).job as Record<string, unknown>
    const jobQuote = job['quote'] as Record<string, unknown> | null
    expect(jobQuote?.['priceCents']).toBe(quote['priceCents'])
    expectNoMachine(jobQuote ?? {}, 'the job quote')

    const invalid = await callAsync(db, 'POST', `/training/quote?orgId=${ORG}`, {
      cookie,
      body: { ...BASE, datasetId: 'ds_missing00000000000' },
    })
    expect(invalid.res.statusCode).toBe(422)
    expect(errorCode(invalid.res)).toBe('training-lifecycle.DATASET_INVALID')
  })

  it('the estimate answers one price plus its confidence and provenance, and refuses an unoffered method', async () => {
    const { res } = await callAsync(db, 'POST', `/billing/training/estimate?orgId=${ORG}`, {
      cookie,
      body: { modelSizeB: 7, datasetRows: 10000, method: 'lora', epochs: 3 },
    })
    expect(res.statusCode).toBe(200)
    const estimate = peelEnvelope<{ estimate: Record<string, unknown> }>(res.json()).estimate
    expect(typeof estimate['priceCents']).toBe('number')
    expect(['empirical', 'heuristic']).toContain(estimate['confidence'])
    expect(['measured', 'heuristic']).toContain(estimate['priceProvenance'])
    expectNoMachine(estimate, 'the estimate')

    const refused = await callAsync(db, 'POST', `/billing/training/estimate?orgId=${ORG}`, {
      cookie,
      body: { modelSizeB: 7, datasetRows: 10000, method: 'full_ft', epochs: 3 },
    })
    expect(refused.res.statusCode).toBe(400)
  })

  it('the estimate refuses a base over the ADR-0561 bound with no price', async () => {
    const { res } = await callAsync(db, 'POST', `/billing/training/estimate?orgId=${ORG}`, {
      cookie,
      body: { modelSizeB: 70, datasetRows: 10000, method: 'lora', epochs: 3 },
    })
    expect(res.statusCode).toBe(400)
    expect(errorCode(res)).toBe('training-lifecycle.BASE_MODEL_OUT_OF_SCOPE')
    const body = res.json() as { error: { message: string; details?: unknown } }
    expect(body.error.message).toContain('70B')
    expect(body.error.details).toBeUndefined()
  })

  it('the estimate carries the field path when a declared number is out of range', async () => {
    const { res } = await callAsync(db, 'POST', `/billing/training/estimate?orgId=${ORG}`, {
      cookie,
      body: { modelSizeB: 7, datasetRows: 0, method: 'lora', epochs: 3 },
    })
    expect(res.statusCode).toBe(400)
    expect(errorCode(res)).toBe('core.INVALID_ARGUMENT')
    const details = (res.json() as { error: { details: Record<string, unknown>[] } }).error.details
    expect(details[0]?.['path']).toEqual(['datasetRows'])
    expect(details[0]?.['code']).toBe('too_small')
    expect(details[0]?.['inclusive']).toBe(false)
    expect(details[0]?.['minimum']).toBe(0)
  })
})

const INTERNAL_KEYS = ['resumeCount', 'resumedFromJobId', 'oom', 'progressStep', 'stateChangedAt', 'sourceJobId', 'lockedResumePriceCents']

describe('training job view: allow-list projection + resume verdicts', () => {
  async function failedJob(over: Partial<TrainingJobRow> = {}): Promise<string> {
    const { res } = await callAsync(db, 'POST', `/training/jobs?orgId=${ORG}`, { cookie, body: BASE })
    const id = dig<{ id: string }>(res.json(), 'job').id
    const row = db.jobs.find((j) => j.id === id)!
    Object.assign(row, { state: 'failed', error: 'runner exited 1', progressStep: 5 }, over)
    return id
  }

  async function resumePath(jobId: string) {
    return callAsync(db, 'POST', `/training/jobs/${jobId}/resume?orgId=${ORG}`, { cookie })
  }

  it('the job view ships the derived resume pair and no runner bookkeeping', async () => {
    const jobId = await failedJob({ resumeCount: 2 })
    const detail = await callAsync(db, 'GET', `/training/jobs/${jobId}?orgId=${ORG}`, { cookie })
    expect(detail.res.statusCode).toBe(200)
    const job = dig<Record<string, unknown>>(detail.res.json(), 'job')

    expect(job['resume']).toEqual({ count: 2, limit: 3, resumedFrom: null })
    expect(Object.keys(job['resume'] as object).sort()).toEqual(['count', 'limit', 'resumedFrom'])

    for (const key of INTERNAL_KEYS) {
      expect(Object.prototype.hasOwnProperty.call(job, key), `the job view must not leak ${key}`).toBe(false)
    }
    const spec = job['spec'] as Record<string, unknown>
    expect(spec['hyperparameters']).toBeDefined()
    expect(Object.prototype.hasOwnProperty.call(spec, 'framework')).toBe(false)
    expect(Object.prototype.hasOwnProperty.call(spec, 'maxSteps')).toBe(false)

    const list = await callAsync(db, 'GET', `/training/jobs?orgId=${ORG}`, { cookie })
    const rows = peelEnvelope<{ jobs: Record<string, unknown>[] }>(list.res.json()).jobs
    const listed = rows.find((j) => j['id'] === jobId)!
    expect(listed['resume']).toEqual({ count: 2, limit: 3, resumedFrom: null })
    for (const key of INTERNAL_KEYS) {
      expect(Object.prototype.hasOwnProperty.call(listed, key), `the list must not leak ${key}`).toBe(false)
    }
  })

  it('OOM is a row FLAG, not a guess over job.error', async () => {
    const sounding = await failedJob({ error: 'CUDA out of memory while training' })
    const okRes = await resumePath(sounding)
    expect(okRes.res.statusCode, JSON.stringify(okRes.res.json())).toBe(200)
    expect(dig<Record<string, unknown>>(okRes.res.json(), 'job').resume).toEqual({ count: 1, limit: 3, resumedFrom: null })

    const flagged = await failedJob({ oom: true, error: 'runner exited 1' })
    const refused = await resumePath(flagged)
    expect(refused.res.statusCode).toBe(409)
    expect(code(refused.res)).toBe('training-lifecycle.NON_RECOVERABLE_FAILURE')
  })

  it('the resume verdicts answer in the backend order: OOM → limit → checkpoint', async () => {
    const notFailed = await failedJob()
    db.jobs.find((j) => j.id === notFailed)!.state = 'running'
    const stale = await resumePath(notFailed)
    expect(stale.res.statusCode).toBe(409)
    expect(code(stale.res)).toBe('training-lifecycle.INVALID_STATE_TRANSITION')

    const oomAndSpent = await failedJob({ oom: true, resumeCount: 3 })
    expect(code((await resumePath(oomAndSpent)).res)).toBe('training-lifecycle.NON_RECOVERABLE_FAILURE')

    const spent = await failedJob({ resumeCount: 3 })
    const limit = await resumePath(spent)
    expect(limit.res.statusCode).toBe(409)
    expect(code(limit.res)).toBe('training-lifecycle.RESUME_LIMIT_EXCEEDED')

    const noCheckpoint = await failedJob({ progressStep: 0 })
    const missing = await resumePath(noCheckpoint)
    expect(missing.res.statusCode, 'a job that never saved has nothing to resume from → 404').toBe(404)
    expect(code(missing.res)).toBe('training-lifecycle.CHECKPOINT_NOT_FOUND')
  })

  it('a malformed orgId is a 400 and a legal foreign one a 403 — shape first, membership second', async () => {
    const malformed = await callAsync(db, 'GET', '/training/jobs?orgId=org_acme000000000000000000', { cookie })
    expect(malformed.res.statusCode).toBe(400)
    expect(code(malformed.res)).toBe('core.INVALID_ARGUMENT')

    const foreign = await callAsync(db, 'GET', '/training/jobs?orgId=99999999-9999-4999-8999-999999999999', { cookie })
    expect(foreign.res.statusCode).toBe(403)
    expect(code(foreign.res)).toBe('org.NOT_A_MEMBER')
  })

  it('an anonymous org-scoped read answers 401 and leaks no row', async () => {
    for (const orgId of [ORG, 'org_acme000000000000000000', '99999999-9999-4999-8999-999999999999']) {
      const { res } = await callAsync(db, 'GET', `/training/jobs?orgId=${orgId}`)
      expect(res.statusCode, `anonymous ?orgId=${orgId}`).toBe(401)
      expect(code(res)).toBe('auth.UNAUTHENTICATED')
    }
  })
})

describe('training resume admission & locked quote (#93)', () => {
  async function failedJob(over: Partial<TrainingJobRow> = {}): Promise<string> {
    const { res } = await callAsync(db, 'POST', `/training/jobs?orgId=${ORG}`, { cookie, body: BASE })
    expect(res.statusCode).toBe(200)
    const id = dig<{ id: string }>(res.json(), 'job').id
    const row = db.jobs.find((j) => j.id === id)!
    Object.assign(row, { state: 'failed', error: 'runner exited 1', progressStep: 5 }, over)
    return id
  }

  function drainWallet(remainingCents = 0): void {
    const bal = db.contractBalances.find((b) => b.orgId === ORG)!
    bal.balanceCents = remainingCents
    db.creditGrants = db.creditGrants.filter((g) => g.orgId !== ORG)
  }

  const grantRow = (id: string, amountCents: number, overrides: Partial<Db['creditGrants'][number]> = {}) => ({
    id,
    orgId: ORG,
    amountCents,
    reason: 'ops' as const,
    sourceOrgId: null,
    channel: 'test',
    source: null,
    issuedAt: new Date(db.now()).toISOString(),
    expiresAt: null,
    state: 'active' as const,
    ...overrides,
  })

  function saturateGpuCapacity(): void {
    const deploymentGpus = db.deployments
      .filter((d) => d.orgId === ORG && ['creating', 'provisioning', 'loading', 'cold_starting', 'ready', 'idle', 'scaling_down', 'training_hold'].includes(d.state))
      .reduce((sum, d) => sum + d.gpuCount, 0)
    const trainingGpus = db.jobs
      .filter((j) => j.orgId === ORG && ['provisioning', 'initializing', 'running', 'checkpointing', 'finalizing'].includes(j.state))
      .reduce((sum, j) => sum + j.gpuCount, 0)
    const evalGpus = db.evalRuns
      .filter((r) => r.orgId === ORG && r.state === 'running')
      .reduce((sum, r) => sum + (r.candidateSummary?.gpuCount ?? 1), 0)
    const needed = Math.max(0, 10 - deploymentGpus - trainingGpus - evalGpus)
    for (let i = 0; i < needed; i++) {
      const now = new Date(db.now()).toISOString()
      db.jobs.push({
        id: `job_sat_${i}`,
        orgId: ORG,
        baseModelId: BASE.baseModelId,
        baseVersionId: BASE.baseVersionId,
        datasetId: BASE.datasetId,
        method: 'lora',
        gpuType: 'L20-48G',
        gpuCount: 1,
        state: 'running',
        outputVersionId: null,
        resumeCount: 0,
        oom: false,
        progressStep: 50,
        lockedResumePriceCents: 200,
        stateChangedAt: db.now(),
        createdAt: now,
        updatedAt: now,
      })
    }
  }

  it('persists an immutable locked resume price at submit that stays hidden from the wire and unaffected by later catalog rate changes', async () => {
    const { res } = await callAsync(db, 'POST', `/training/jobs?orgId=${ORG}`, { cookie, body: BASE })
    expect(res.statusCode).toBe(200)
    const wireJob = dig<Record<string, unknown>>(res.json(), 'job')
    expect(Object.prototype.hasOwnProperty.call(wireJob, 'lockedResumePriceCents')).toBe(false)

    const row = db.jobs.find((j) => j.id === wireJob['id'])!
    const locked = row.lockedResumePriceCents
    expect(locked).toBeGreaterThan(0)
    expect(Object.getOwnPropertyDescriptor(row, 'lockedResumePriceCents')?.writable).toBe(false)

    for (const gpu of db.gpuTypes) gpu.pricePerSecondCny *= 100
    expect(row.lockedResumePriceCents).toBe(locked)
  })

  it('a drained wallet returns 429 training-lifecycle.QUOTA_EXCEEDED with retryAfter and leaves state/resumeCount unchanged', async () => {
    const jobId = await failedJob({ resumeCount: 1 })
    const row = db.jobs.find((j) => j.id === jobId)!
    drainWallet(row.lockedResumePriceCents - 1)

    const { res } = await callAsync(db, 'POST', `/training/jobs/${jobId}/resume?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(429)
    expect(code(res)).toBe('training-lifecycle.QUOTA_EXCEEDED')
    expect(Number(res.header('retry-after'))).toBe(60)
    const details = (res.json() as { error: { details?: { retryAfter?: number } } }).error.details
    expect(details?.retryAfter).toBe(60)

    expect(row.state).toBe('failed')
    expect(row.resumeCount).toBe(1)
  })

  it('saturated GPU capacity returns 429 training-lifecycle.QUOTA_EXCEEDED with retryAfter and leaves state/resumeCount unchanged', async () => {
    const jobId = await failedJob({ resumeCount: 1 })
    const row = db.jobs.find((j) => j.id === jobId)!
    saturateGpuCapacity()

    const { res } = await callAsync(db, 'POST', `/training/jobs/${jobId}/resume?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(429)
    expect(code(res)).toBe('training-lifecycle.QUOTA_EXCEEDED')
    expect(Number(res.header('retry-after'))).toBe(60)
    const details = (res.json() as { error: { details?: { retryAfter?: number } } }).error.details
    expect(details?.retryAfter).toBe(60)

    expect(row.state).toBe('failed')
    expect(row.resumeCount).toBe(1)
  })

  it('funded wallet with available capacity resumes once and transitions to initializing', async () => {
    const jobId = await failedJob()
    const row = db.jobs.find((j) => j.id === jobId)!
    drainWallet(row.lockedResumePriceCents)

    const { res } = await callAsync(db, 'POST', `/training/jobs/${jobId}/resume?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const resumed = dig<{ state: string; resume: { count: number; limit: number; resumedFrom: string | null } }>(res.json(), 'job')
    expect(resumed.state).toBe('initializing')
    expect(resumed.resume).toEqual({ count: 1, limit: 3, resumedFrom: null })
    expect(row.state).toBe('initializing')
    expect(row.resumeCount).toBe(1)

    const second = await callAsync(db, 'POST', `/training/jobs/${jobId}/resume?orgId=${ORG}`, { cookie })
    expect(second.res.statusCode).toBe(409)
    expect(code(second.res)).toBe('training-lifecycle.INVALID_STATE_TRANSITION')
    expect(row.resumeCount).toBe(1)
  })

  it('submit stays balance-only: over-cap jobs queue when funded, and drained wallets receive 429 QUOTA_EXCEEDED', async () => {
    saturateGpuCapacity()

    const queued = await callAsync(db, 'POST', `/training/jobs?orgId=${ORG}`, { cookie, body: BASE })
    expect(queued.res.statusCode).toBe(200)
    expect(dig<{ state: string }>(queued.res.json(), 'job').state).toBe('queued')

    const countBefore = db.jobs.length
    drainWallet(0)
    const refused = await callAsync(db, 'POST', `/training/jobs?orgId=${ORG}`, { cookie, body: BASE })
    expect(refused.res.statusCode).toBe(429)
    expect(code(refused.res)).toBe('training-lifecycle.QUOTA_EXCEEDED')
    expect(Number(refused.res.header('retry-after'))).toBe(60)
    expect(db.jobs.length).toBe(countBefore)
  })

  it('resume admission runs before OOM, resume-limit, and checkpoint verdicts', async () => {
    const jobId = await failedJob({ oom: true, resumeCount: 3, progressStep: 0 })
    drainWallet(0)

    const { res } = await callAsync(db, 'POST', `/training/jobs/${jobId}/resume?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(429)
    expect(code(res)).toBe('training-lifecycle.QUOTA_EXCEEDED')
    expect(Number(res.header('retry-after'))).toBe(60)
    expect(db.jobs.find((j) => j.id === jobId)?.resumeCount).toBe(3)
  })

  it('resume admission counts only active unexpired grant remainders', async () => {
    const jobId = await failedJob()
    const row = db.jobs.find((j) => j.id === jobId)!
    drainWallet(0)
    const now = db.now()
    db.creditGrants.push(
      grantRow('grant_active', row.lockedResumePriceCents + 100, {
        issuedAt: new Date(now - 1000).toISOString(),
      }),
      grantRow('grant_expired', row.lockedResumePriceCents * 10, {
        issuedAt: new Date(now - 2000).toISOString(),
        expiresAt: new Date(now).toISOString(),
      }),
      grantRow('grant_breakage', row.lockedResumePriceCents * 10, {
        issuedAt: new Date(now - 2000).toISOString(),
        state: 'breakage',
      }),
    )
    db.creditGrantEntries.push({
      id: 'grant_entry_active',
      orgId: ORG,
      grantId: 'grant_active',
      amountCents: 101,
      idempotencyKey: 'training-resume:test#grant_active',
      createdAt: new Date(now).toISOString(),
    })

    const refused = await callAsync(db, 'POST', `/training/jobs/${jobId}/resume?orgId=${ORG}`, { cookie })
    expect(refused.res.statusCode).toBe(429)
    expect(row.state).toBe('failed')

    db.creditGrants.push(grantRow('grant_remainder', 1, { issuedAt: new Date(now).toISOString() }))
    const resumed = await callAsync(db, 'POST', `/training/jobs/${jobId}/resume?orgId=${ORG}`, { cookie })
    expect(resumed.res.statusCode).toBe(200)
    expect(row.state).toBe('initializing')
  })

  it('an expired paid balance is not drawable for resume admission', async () => {
    const jobId = await failedJob()
    drainWallet(0)
    const balance = db.contractBalances.find((b) => b.orgId === ORG)!
    balance.balanceCents = 1_000_000
    balance.expiresAt = new Date(db.now() - 1).toISOString()

    const { res } = await callAsync(db, 'POST', `/training/jobs/${jobId}/resume?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(429)
    expect(code(res)).toBe('training-lifecycle.QUOTA_EXCEEDED')
  })

  it('the resume GPU cap includes deployments and running eval legs', async () => {
    const jobId = await failedJob()
    for (const deployment of db.deployments) {
      if (deployment.orgId === ORG) deployment.state = 'failed'
    }
    for (const job of db.jobs) {
      if (job.orgId === ORG) job.state = 'failed'
    }
    for (const run of db.evalRuns) {
      if (run.orgId === ORG) run.state = 'completed'
    }
    const deployment = db.deployments.find((d) => d.id === 'dep_qwentest0000000000000')!
    deployment.state = 'ready'
    deployment.gpuCount = 9
    const run = db.evalRuns.find((r) => r.orgId === ORG)!
    run.state = 'running'
    run.candidateSummary = null
    run.baseSummary = null

    const { res } = await callAsync(db, 'POST', `/training/jobs/${jobId}/resume?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(429)
    expect(code(res)).toBe('training-lifecycle.QUOTA_EXCEEDED')
    expect((res.json() as { error: { message: string } }).error.message).toContain('(10/10 GPUs held)')
  })
})
