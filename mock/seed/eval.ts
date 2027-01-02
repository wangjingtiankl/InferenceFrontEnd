import type { EvalRunRow } from '../rows'
import { buildEvalReport } from '../machines'
import type { SeedCtx } from './ctx'

export function seedEval(ctx: SeedCtx): void {
  const { db, t, iso } = ctx
  const evalCompleted: EvalRunRow = {
    id: 'evr_passdemo00000000000',
    orgId: '11111111-1111-4111-8111-111111111111',
    candidateVersionId: 'ver_llamav2ft0000000000000',
    baseVersionId: 'ver_llamav100000000000000',
    mode: 'paired',
    datasetId: 'ds_sftdemo000000000000000',
    state: 'completed',
    scorer: { type: 'contains', caseSensitive: false, trimWhitespace: true },
    gpuType: 'A100-80G',
    examplesCount: 200,
    candidateSummary: null,
    baseSummary: null,
    chargedCny: null,
    reportUri: null,
    report: null,
    error: null,
    stateChangedAt: t - 2 * 864e5,
    createdAt: iso(t - 2 * 864e5 - 60_000),
    updatedAt: iso(t - 2 * 864e5),
  }
  evalCompleted.report = buildEvalReport(db, evalCompleted)
  evalCompleted.candidateSummary = evalCompleted.report.candidate.summary
  evalCompleted.baseSummary = evalCompleted.report.base?.summary ?? null
  evalCompleted.chargedCny = Number(((evalCompleted.candidateSummary.chargedCny ?? 0) + (evalCompleted.baseSummary?.chargedCny ?? 0)).toFixed(4))
  evalCompleted.reportUri = `models/${evalCompleted.orgId}/eval-runs/${evalCompleted.id}/report.json`
  db.evalRuns.push(evalCompleted)

  const evalJudge: EvalRunRow = {
    id: 'evr_judgedemo00000000000',
    orgId: '11111111-1111-4111-8111-111111111111',
    candidateVersionId: 'ver_llamav2ft0000000000000',
    baseVersionId: 'ver_llamav100000000000000',
    mode: 'paired',
    datasetId: 'ds_sftdemo000000000000000',
    state: 'completed',
    scorer: {
      type: 'judge',
      caseSensitive: false,
      trimWhitespace: true,
      judgeVersionId: 'ver_qwenv10000000000000000',
      rubric: 'PASS if the answer is factually consistent with the reference answer; FAIL otherwise',
    },
    gpuType: 'A100-80G',
    examplesCount: 60,
    candidateSummary: null,
    baseSummary: null,
    chargedCny: null,
    reportUri: null,
    report: null,
    error: null,
    stateChangedAt: t - 12 * 3600_000,
    createdAt: iso(t - 12 * 3600_000 - 60_000),
    updatedAt: iso(t - 12 * 3600_000),
  }
  evalJudge.report = buildEvalReport(db, evalJudge)
  evalJudge.candidateSummary = evalJudge.report.candidate.summary
  evalJudge.baseSummary = evalJudge.report.base?.summary ?? null
  evalJudge.chargedCny = Number(((evalJudge.candidateSummary.chargedCny ?? 0) + (evalJudge.baseSummary?.chargedCny ?? 0)).toFixed(4))
  evalJudge.reportUri = `models/${evalJudge.orgId}/eval-runs/${evalJudge.id}/report.json`
  db.evalRuns.push(evalJudge)

  const evalFailed: EvalRunRow = {
    id: 'evr_faileddemo00000000000',
    orgId: '11111111-1111-4111-8111-111111111111',
    candidateVersionId: 'ver_qwenv10000000000000000',
    baseVersionId: 'ver_llamav100000000000000',
    mode: 'paired',
    datasetId: 'ds_dpopairs00000000000000',
    state: 'failed',
    scorer: { type: 'exact_match', caseSensitive: false, trimWhitespace: true },
    gpuType: 'A100-80G',
    examplesCount: 120,
    candidateSummary: null,
    baseSummary: null,
    chargedCny: null,
    reportUri: null,
    report: null,
    error: 'Output was truncated on 3 of 8 answers, so the run was refused and unbilled (mock seed)',
    errorCode: 'eval.EVAL_OUTPUT_TRUNCATED',
    stateChangedAt: t - 864e5,
    createdAt: iso(t - 864e5 - 60_000),
    updatedAt: iso(t - 864e5),
  }
  const failedReport = buildEvalReport(db, evalFailed)
  evalFailed.candidateSummary = failedReport.candidate.summary
  evalFailed.chargedCny = failedReport.candidate.summary.chargedCny
  db.evalRuns.push(evalFailed)

  const evalSingle: EvalRunRow = {
    id: 'evr_singledemo0000000000',
    orgId: '11111111-1111-4111-8111-111111111111',
    candidateVersionId: 'ver_llamav2ft0000000000000',
    baseVersionId: null,
    mode: 'single',
    datasetId: 'ds_sftdemo000000000000000',
    state: 'completed',
    scorer: { type: 'exact_match', caseSensitive: false, trimWhitespace: true },
    gpuType: 'A100-80G',
    examplesCount: 40,
    candidateSummary: null,
    baseSummary: null,
    chargedCny: null,
    reportUri: null,
    report: null,
    error: null,
    stateChangedAt: t - 6 * 3600_000,
    createdAt: iso(t - 6 * 3600_000 - 60_000),
    updatedAt: iso(t - 6 * 3600_000),
  }
  evalSingle.report = buildEvalReport(db, evalSingle)
  evalSingle.candidateSummary = evalSingle.report.candidate.summary
  evalSingle.chargedCny = evalSingle.candidateSummary.chargedCny
  evalSingle.reportUri = `models/${evalSingle.orgId}/eval-runs/${evalSingle.id}/report.json`
  db.evalRuns.push(evalSingle)
}
