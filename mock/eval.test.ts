import { describe, expect, it } from 'vitest'
import { tick } from './machines'
import { callAsync, makeDb, demoCookie, ORG } from './testkit'
import type { EvalReport, EvalRun } from '../src/types/api'

const T0 = 1_700_000_000_000

describe('eval run mock (§6.3)', () => {
  it('tiers list both modes; the quote locks a price; a tiered run settles at the locked price with no leg-between', async () => {
    const { db, setNow } = makeDb(T0)
    const cookie = await demoCookie(db)

    const tiers = await callAsync(db, 'GET', `/eval/tiers?orgId=${ORG}`, { cookie })
    expect(tiers.res.statusCode).toBe(200)
    const tierList = (tiers.res.json() as { data: { tiers: Array<{ id: string; mode: string; examplesCount: number }> } }).data.tiers
    expect(tierList.map((t) => t.mode).sort()).toEqual(['paired', 'single'])

    const body = {
      candidateVersionId: 'ver_llamav2ft0000000000000',
      baseVersionId: 'ver_llamav100000000000000',
      datasetId: 'ds_sftdemo000000000000000',
      scorer: { type: 'contains' },
      resolutionTierId: 'paired-standard',
    }
    const quoteRes = await callAsync(db, 'POST', `/eval/quote?orgId=${ORG}`, { cookie, body })
    expect(quoteRes.res.statusCode).toBe(200)
    const quote = (quoteRes.res.json() as { data: { quote: { priceCents: number; samples: number; chargedOn: string } } }).data.quote
    expect(typeof quote.priceCents).toBe('number')
    expect(quote.chargedOn).toBe('run_completion')
    expect(db.evalRuns.length).toBeGreaterThan(0)
    const runsBefore = db.evalRuns.length

    const tooFew = await callAsync(db, 'POST', `/eval/quote?orgId=${ORG}`, { cookie, body: { ...body, limit: 10 } })
    expect(tooFew.res.statusCode).toBe(400)

    const { res } = await callAsync(db, 'POST', `/eval/runs?orgId=${ORG}`, { cookie, body })
    expect(res.statusCode).toBe(200)
    expect(db.evalRuns.length).toBe(runsBefore + 1)
    const run = (res.json() as { data: { run: EvalRun } }).data.run
    expect(run.resolutionTierId).toBe('paired-standard')
    expect(run.quote?.priceCents).toBe(quote.priceCents)

    setNow(T0 + 2000); tick(db, db.now())
    setNow(T0 + 2000 + 9000); tick(db, db.now())
    const poll = await callAsync(db, 'GET', `/eval/runs/${run.id}?orgId=${ORG}`, { cookie })
    const polled = (poll.res.json() as { data: { run: EvalRun; settledLegs: unknown } }).data
    expect(polled.run.state).toBe('completed')
    expect(polled.run.chargedCny).toBe(Number((quote.priceCents / 100).toFixed(4)))
    expect(polled.settledLegs).toBeNull()
  })
  it('POST /eval/runs validates: same versions → 400, unknown dataset → 404', async () => {
    const { db } = makeDb(T0)
    const cookie = await demoCookie(db)
    const same = await callAsync(db, 'POST', `/eval/runs?orgId=${ORG}`, {
      cookie,
      body: { candidateVersionId: 'ver_qwenv10000000000000000', baseVersionId: 'ver_qwenv10000000000000000', datasetId: 'ds_sftdemo000000000000000' },
    })
    expect(same.res.statusCode).toBe(400)
    expect((same.res.json() as { error: { code: string } }).error.code).toBe('core.INVALID_ARGUMENT')

    const missing = await callAsync(db, 'POST', `/eval/runs?orgId=${ORG}`, {
      cookie,
      body: { candidateVersionId: 'ver_qwenv10000000000000000', baseVersionId: 'ver_llamav100000000000000', datasetId: 'ds_missing00000000000' },
    })
    expect(missing.res.statusCode).toBe(404)
    expect((missing.res.json() as { error: { code: string } }).error.code).toBe('training-lifecycle.DATASET_NOT_FOUND')

      await callAsync(db, 'POST', `/datasets?orgId=${ORG}`, { cookie, body: { name: 'csv-nope', format: 'csv', manifestUri: 's3://mock/d.csv', rowCount: 10 } })
    const csv = await callAsync(db, 'POST', `/eval/runs?orgId=${ORG}`, {
      cookie,
      body: { candidateVersionId: 'ver_qwenv10000000000000000', baseVersionId: 'ver_llamav100000000000000', datasetId: db.datasets.find((d) => d.format === 'csv')!.id },
    })
    expect(csv.res.statusCode).toBe(400)
    expect((csv.res.json() as { error: { code: string } }).error.code).toBe('eval.UNSUPPORTED_DATASET_FORMAT')
  })

  it('queued → running → completed with a comparable report (both legs, same examples)', async () => {
    const { db, setNow } = makeDb(T0)
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/eval/runs?orgId=${ORG}`, {
      cookie,
      body: { candidateVersionId: 'ver_llamav2ft0000000000000', baseVersionId: 'ver_llamav100000000000000', datasetId: 'ds_sftdemo000000000000000', scorer: { type: 'contains' }, limit: 8 },
    })
    expect(res.statusCode).toBe(200)
    const run = (res.json() as { data: { run: EvalRun } }).data.run
    expect(run.state).toBe('queued')
    expect(run.examplesCount).toBe(8)
    expect(run.candidateSummary).toBeNull()
    expect(run.scorer).toEqual({ type: 'contains', caseSensitive: false, trimWhitespace: true })

    setNow(T0 + 2000); tick(db, db.now())
    expect(db.evalRuns.find((r) => r.id === run.id)!.state).toBe('running')
    setNow(T0 + 2000 + 9000); tick(db, db.now())
    const done = db.evalRuns.find((r) => r.id === run.id)!
    expect(done.state).toBe('completed')
    expect(done.reportUri).toBeTruthy()

    const poll = await callAsync(db, 'GET', `/eval/runs/${run.id}?orgId=${ORG}`, { cookie })
    expect(poll.res.statusCode).toBe(200)
    const body = poll.res.json() as { data: { run: EvalRun; report: EvalReport | null } }
    expect(body.data.run.state).toBe('completed')
    const report = body.data.report
    expect(report).not.toBeNull()
    expect(report!.runId).toBe(run.id)
    expect(report!.mode).toBe('paired')
    expect(report!.candidate.examples.length).toBe(8)
    expect(report!.base!.examples.length).toBe(8)
    const cmp = report!.comparison!
    expect(['candidate', 'base', 'tie']).toContain(cmp.winner)
    expect(cmp.winner).toBe(cmp.delta > 0 ? 'candidate' : cmp.delta < 0 ? 'base' : 'tie')
    expect(report!.candidate.examples.map((e) => e.input)).toEqual(report!.base!.examples.map((e) => e.input))
    expect(report!.passRateStats).toBeUndefined()
    for (const ex of report!.candidate.examples) {
      expect([0, 1]).toContain(ex.score)
      expect(ex.detail.length).toBeGreaterThan(0)
    }
  })

  it('mode single: no base leg, no comparison — a rate plus a Wilson interval instead', async () => {
    const { db, setNow } = makeDb(T0)
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'POST', `/eval/runs?orgId=${ORG}`, {
      cookie,
      body: { candidateVersionId: 'ver_llamav2ft0000000000000', datasetId: 'ds_sftdemo000000000000000', mode: 'single', scorer: { type: 'exact_match' }, limit: 20 },
    })
    expect(res.statusCode).toBe(200)
    const run = (res.json() as { data: { run: EvalRun } }).data.run
    expect(run.mode).toBe('single')
    expect(run.baseVersionId).toBeNull()

    const halfPaired = await callAsync(db, 'POST', `/eval/runs?orgId=${ORG}`, {
      cookie,
      body: { candidateVersionId: 'ver_llamav2ft0000000000000', datasetId: 'ds_sftdemo000000000000000' },
    })
    expect(halfPaired.res.statusCode).toBe(400)
    expect((halfPaired.res.json() as { error: { code: string } }).error.code).toBe('core.INVALID_ARGUMENT')

    const overSingle = await callAsync(db, 'POST', `/eval/runs?orgId=${ORG}`, {
      cookie,
      body: { candidateVersionId: 'ver_llamav2ft0000000000000', baseVersionId: 'ver_llamav100000000000000', datasetId: 'ds_sftdemo000000000000000', mode: 'single' },
    })
    expect(overSingle.res.statusCode).toBe(400)

    setNow(T0 + 2000); tick(db, db.now())
    setNow(T0 + 2000 + 9000); tick(db, db.now())
    const poll = await callAsync(db, 'GET', `/eval/runs/${run.id}?orgId=${ORG}`, { cookie })
    const report = (poll.res.json() as { data: { report: EvalReport | null } }).data.report
    expect(report!.mode).toBe('single')
    expect(report!.base).toBeUndefined()
    expect(report!.comparison).toBeUndefined()
    expect(report!.candidate.examples.length).toBe(20)
    const stats = report!.passRateStats!
    expect(stats.n).toBe(20)
    expect(stats.requestedExamples).toBe(20)
    expect(stats.interval[0]!).toBeLessThanOrEqual(stats.interval[1]!)
    expect(stats.passedCount / stats.n).toBeGreaterThanOrEqual(stats.interval[0]!)
    expect(stats.passedCount / stats.n).toBeLessThanOrEqual(stats.interval[1]!)
    expect(stats.measurement.length).toBeGreaterThan(0)
  })

  it('judge scorer: stored verbatim; missing fields → 400, unknown judge version → 404', async () => {
    const { db } = makeDb(T0)
    const cookie = await demoCookie(db)
    const legs = { candidateVersionId: 'ver_llamav2ft0000000000000', baseVersionId: 'ver_llamav100000000000000', datasetId: 'ds_sftdemo000000000000000' }

    const missing = await callAsync(db, 'POST', `/eval/runs?orgId=${ORG}`, {
      cookie,
      body: { ...legs, scorer: { type: 'judge' } },
    })
    expect(missing.res.statusCode).toBe(400)
    expect((missing.res.json() as { error: { code: string } }).error.code).toBe('core.INVALID_ARGUMENT')

    const unknownJudge = await callAsync(db, 'POST', `/eval/runs?orgId=${ORG}`, {
      cookie,
      body: { ...legs, scorer: { type: 'judge', judgeVersionId: 'ver_missing000000000000', rubric: 'PASS if consistent' } },
    })
    expect(unknownJudge.res.statusCode).toBe(404)
    expect((unknownJudge.res.json() as { error: { code: string } }).error.code).toBe('model-registry.VERSION_NOT_FOUND')

    const { res } = await callAsync(db, 'POST', `/eval/runs?orgId=${ORG}`, {
      cookie,
      body: { ...legs, scorer: { type: 'judge', judgeVersionId: 'ver_qwenv10000000000000000', rubric: 'PASS if consistent' } },
    })
    expect(res.statusCode).toBe(200)
    const run = (res.json() as { data: { run: EvalRun } }).data.run
    expect(run.scorer).toEqual({ type: 'judge', caseSensitive: false, trimWhitespace: true, judgeVersionId: 'ver_qwenv10000000000000000', rubric: 'PASS if consistent' })
  })

  it('list returns runs newest first, seeded completed run carries a stored report', async () => {
    const { db } = makeDb(T0)
    const cookie = await demoCookie(db)
    const { res } = await callAsync(db, 'GET', `/eval/runs?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const runs = (res.json() as { data: { runs: EvalRun[] } }).data.runs
    expect(runs.length).toBeGreaterThanOrEqual(2)
    const completed = db.evalRuns.find((r) => r.id === 'evr_passdemo00000000000')!
    expect(completed.state).toBe('completed')
    expect(completed.report).not.toBeNull()
    expect(completed.report!.comparison!.winner).toBe('candidate')
    expect(runs.every((r) => !('report' in r) && !('stateChangedAt' in r))).toBe(true)
  })

  it('the tenant wire carries no machine fact, and the fee slot is what was paid', async () => {
    const { db } = makeDb(T0)
    const cookie = await demoCookie(db)

    const list = await callAsync(db, 'GET', `/eval/runs?orgId=${ORG}`, { cookie })
    const detail = await callAsync(db, 'GET', `/eval/runs/evr_passdemo00000000000?orgId=${ORG}`, { cookie })
    const failed = await callAsync(db, 'GET', `/eval/runs/evr_faileddemo00000000000?orgId=${ORG}`, { cookie })
    const wire = JSON.stringify([list.res.json(), detail.res.json(), failed.res.json()])
    for (const word of ['gpuType', 'gpuSeconds', 'gpuCount', 'costCny', 'basis', 'atoms', 'throughput', 'priceFactor']) {
      expect(wire).not.toContain(word)
    }

    const runs = (list.res.json() as { data: { runs: EvalRun[] } }).data.runs
    const settled = runs.find((r) => r.id === 'evr_passdemo00000000000')!
    expect(settled.chargedCny).toBeGreaterThan(0)

    const failedBody = (failed.res.json() as { data: { run: EvalRun; settledLegs: { leg: string; chargedCny: number }[] } }).data
    expect(failedBody.run.state).toBe('failed')
    expect(failedBody.run.errorCode).toBe('eval.EVAL_OUTPUT_TRUNCATED')
    expect(failedBody.run.chargedCny).toBeGreaterThan(0)
    expect(failedBody.settledLegs).toEqual([{ leg: 'candidate', chargedCny: failedBody.run.chargedCny }])
  })
})
