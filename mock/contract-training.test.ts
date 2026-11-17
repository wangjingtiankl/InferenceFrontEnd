// Contract test (ADR-0052 §the training face): the tenant declares the JOB,
// the platform declares the MACHINE. Every training response the console
// reads must survive the frontend's own envelope peel and then yield a wire
// that names NO card — not on submit, not on the list, not on the detail, not
// on the progress read, not on the estimate.
//
// The mock mirrors the fixed contract; it is not a second solver: the card it
// derives is its own simplification, and what this file pins is that the card
// NEVER REACHES THE TENANT.
//
// The second half of the face: the job view is an ALLOW-LIST projection, so the
// runner bookkeeping (`resumeCount`, `oom`, `progressStep`, `spec.framework`…)
// stays in the row and the tenant gets the DERIVED `resume` pair instead; and
// the resume route answers with the backend's verdict codes, in its order.
// Both are what src/pages/TrainingDetail.tsx and src/lib/error-taxonomy.ts now
// read, so a drift here makes dev lie about prod.

import { beforeEach, describe, expect, it } from 'vitest'
import { peelEnvelope } from '../src/lib/transport'
import { callAsync, makeDb, demoCookie, ORG, dig } from './testkit'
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

/** Every key of the wire that would name a machine. */
const MACHINE_KEYS = ['gpuType', 'gpuCount', 'gpuRequirements', 'gpuSeconds', 'cardType', 'cardCount']

function expectNoMachine(row: Record<string, unknown>, where: string): void {
  for (const key of MACHINE_KEYS) {
    expect(Object.prototype.hasOwnProperty.call(row, key), `${where} must not name ${key}`).toBe(false)
  }
}

/** The envelope's error code — the console routes on it (src/lib/error-taxonomy.ts). */
function code(res: { json(): unknown }): string {
  return (res.json() as { error: { code: string } }).error.code
}

describe('training face (ADR-0052 §the training face)', () => {
  it('a method outside the ADR-0045 scope → 400 training-lifecycle.METHOD_OUT_OF_SCOPE', async () => {
    // The wire enum still lists six methods; the SERVER accepts lora|qlora
    // only. The mock used to take any of the six and train, so a client could
    // send `full_ft` and see it work in dev while prod refuses at submit.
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

    // The platform's machine is the row's business — and it is NOT the card
    // the body asked for.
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

  it('the estimate answers one price plus its confidence, and refuses an unoffered method', async () => {
    const { res } = await callAsync(db, 'POST', `/billing/training/estimate?orgId=${ORG}`, {
      cookie,
      body: { modelSizeB: 7, datasetRows: 10000, method: 'lora', epochs: 3 },
    })
    expect(res.statusCode).toBe(200)
    const estimate = peelEnvelope<{ estimate: Record<string, unknown> }>(res.json()).estimate
    expect(typeof estimate['priceCents']).toBe('number')
    expect(['empirical', 'heuristic']).toContain(estimate['confidence'])
    expectNoMachine(estimate, 'the estimate')

    const refused = await callAsync(db, 'POST', `/billing/training/estimate?orgId=${ORG}`, {
      cookie,
      body: { modelSizeB: 7, datasetRows: 10000, method: 'full_ft', epochs: 3 },
    })
    expect(refused.res.statusCode).toBe(400)
  })
})

/** The row facts the runner keeps for itself. `sourceJobId` is listed because
 *  the console used to read it off the job as if it were wire — it never was;
 *  the continuation ships as `resume.resumedFrom`. */
const INTERNAL_KEYS = ['resumeCount', 'resumedFromJobId', 'oom', 'progressStep', 'stateChangedAt', 'sourceJobId']

describe('training job view: allow-list projection + resume verdicts', () => {
  /** A job parked in `failed`, with whatever row facts the verdict under test
   *  reads. Created per call so the scenarios never share state. */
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

    // The budget the tenant spends ships as ONE derived pair — the console
    // shows `count/limit` and asserts no cap of its own (ADR-0076).
    expect(job['resume']).toEqual({ count: 2, limit: 3, resumedFrom: null })
    expect(Object.keys(job['resume'] as object).sort()).toEqual(['count', 'limit', 'resumedFrom'])

    for (const key of INTERNAL_KEYS) {
      expect(Object.prototype.hasOwnProperty.call(job, key), `the job view must not leak ${key}`).toBe(false)
    }
    // The tenant's spec is its own submission; framework/maxSteps are runner
    // bookkeeping and stay in the row.
    const spec = job['spec'] as Record<string, unknown>
    expect(spec['hyperparameters']).toBeDefined()
    expect(Object.prototype.hasOwnProperty.call(spec, 'framework')).toBe(false)
    expect(Object.prototype.hasOwnProperty.call(spec, 'maxSteps')).toBe(false)

    // Same projection on the list — the console reads both.
    const list = await callAsync(db, 'GET', `/training/jobs?orgId=${ORG}`, { cookie })
    const rows = peelEnvelope<{ jobs: Record<string, unknown>[] }>(list.res.json()).jobs
    const listed = rows.find((j) => j['id'] === jobId)!
    expect(listed['resume']).toEqual({ count: 2, limit: 3, resumedFrom: null })
    for (const key of INTERNAL_KEYS) {
      expect(Object.prototype.hasOwnProperty.call(listed, key), `the list must not leak ${key}`).toBe(false)
    }
  })

  it('OOM is a row FLAG, not a guess over job.error', async () => {
    // The backend's `lastFailureOom` is a flag the runner stamps. A job that
    // merely SOUNDS like an OOM in its error text resumes: the console must
    // therefore never derive the verdict from the message (it used to).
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

    // Both faults at once: the non-recoverable one is the answer.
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
    // The org-guard admits `orgId` by SHAPE before it reads anything
    // (z.string().uuid() → 400 core.INVALID_ARGUMENT), then by membership
    // (403 org.NOT_A_MEMBER, and an unknown org fails closed to the same 403).
    // The console separates the two facts by STATUS, so a mock that answered
    // 403 to both would hide a client bug behind a permission message.
    const malformed = await callAsync(db, 'GET', '/training/jobs?orgId=org_acme000000000000000000', { cookie })
    expect(malformed.res.statusCode).toBe(400)
    expect(code(malformed.res)).toBe('core.INVALID_ARGUMENT')

    const foreign = await callAsync(db, 'GET', '/training/jobs?orgId=99999999-9999-4999-8999-999999999999', { cookie })
    expect(foreign.res.statusCode).toBe(403)
    expect(code(foreign.res)).toBe('org.NOT_A_MEMBER')
  })

  it('an anonymous org-scoped read answers 401 and leaks no row', async () => {
    // The backend's chain is `resolveOrg` (which PASSES an anonymous request
    // through — it also fronts webhooks and the API-key gateway) and then
    // `requireUser`, so 401 is what an anonymous call gets for ANY orgId —
    // including the seed org's own uuid, which is a public constant in mock
    // mode. `mock/server.ts` gates sessions ABOVE the router, so the served path
    // already 401s; this pins the handler, which `callAsync` dispatches directly —
    // before `resolveOrg` demanded a session that call returned acme's jobs.
    for (const orgId of [ORG, 'org_acme000000000000000000', '99999999-9999-4999-8999-999999999999']) {
      const { res } = await callAsync(db, 'GET', `/training/jobs?orgId=${orgId}`)
      expect(res.statusCode, `anonymous ?orgId=${orgId}`).toBe(401)
      expect(code(res)).toBe('auth.UNAUTHENTICATED')
    }
  })
})
