// Eval run (§6.3) mock coverage — submit validation, 4-state machine, report shape
// vs the console's own wire types (peel happens client-side in apiFetch).

import { describe, expect, it } from 'vitest'
import { tick } from './machines'
import { callAsync, makeDb, demoCookie, ORG } from './testkit'
import type { EvalReport, EvalRun } from '../src/types/api'

const T0 = 1_700_000_000_000

describe('eval run mock (§6.3)', () => {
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

    // non-jsonl dataset is rejected (contract §7.6 — eval datasets are jsonl only)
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
    expect(report!.candidate.examples.length).toBe(8)
    expect(report!.base.examples.length).toBe(8)
    expect(report!.comparison.candidateAvgScore).toBeGreaterThanOrEqual(report!.comparison.baseAvgScore)
    expect(['candidate', 'base', 'tie']).toContain(report!.comparison.winner)
    for (const ex of report!.candidate.examples) {
      expect([0, 1]).toContain(ex.score)
      expect(ex.detail.length).toBeGreaterThan(0)
    }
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
    expect(completed.report!.comparison.winner).toBe('candidate')
    // run row on the wire has no report/stateChangedAt (mirrors backend EvalRun)
    expect(runs.every((r) => !('report' in r) && !('stateChangedAt' in r))).toBe(true)
  })
})
