// Contract test (ADR-0052 §the training face): the tenant declares the JOB,
// the platform declares the MACHINE. Every training response the console
// reads must survive the frontend's own envelope peel and then yield a wire
// that names NO card — not on submit, not on the list, not on the detail, not
// on the progress read, not on the estimate.
//
// The mock mirrors the fixed contract; it is not a second solver: the card it
// derives is its own simplification, and what this file pins is that the card
// NEVER REACHES THE TENANT.

import { beforeEach, describe, expect, it } from 'vitest'
import { peelEnvelope } from '../src/lib/transport'
import { callAsync, makeDb, demoCookie, ORG, dig } from './testkit'
import type { Db } from './rows'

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
    expect((res.json() as { error: { code: string } }).error.code).toBe('training-lifecycle.METHOD_OUT_OF_SCOPE')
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
