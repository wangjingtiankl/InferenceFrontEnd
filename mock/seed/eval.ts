// Eval seeds (§6.3) — one completed contains run, one judge-scored run
// (issue 14), one single-mode run (ADR-0050), one failed. Split from seed.ts (#37).

import type { EvalRunRow } from '../rows'
import { buildEvalReport } from '../machines'
import type { SeedCtx } from './ctx'

export function seedEval(ctx: SeedCtx): void {
  const { db, t, iso } = ctx
  // ── Eval runs (§6.3): one completed (fine-tune vs base, full report), one failed ──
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
    examplesCount: 200, // min(1200 rows, eval.maxExamples=200)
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
  evalCompleted.report = buildEvalReport(evalCompleted)
  evalCompleted.candidateSummary = evalCompleted.report.candidate.summary
  evalCompleted.baseSummary = evalCompleted.report.base?.summary ?? null
  // The run's ONE fee slot (#61): what it was actually charged.
  evalCompleted.chargedCny = Number(((evalCompleted.candidateSummary.chargedCny ?? 0) + (evalCompleted.baseSummary?.chargedCny ?? 0)).toFixed(4))
  evalCompleted.reportUri = `models/${evalCompleted.orgId}/eval-runs/${evalCompleted.id}/report.json`
  db.evalRuns.push(evalCompleted)

  // A judge-scored completed run (issue 14) — same legs as the contains run so
  // the demo shows both scorer types on the same comparison; newest row.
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
  evalJudge.report = buildEvalReport(evalJudge)
  evalJudge.candidateSummary = evalJudge.report.candidate.summary
  evalJudge.baseSummary = evalJudge.report.base?.summary ?? null
  evalJudge.chargedCny = Number(((evalJudge.candidateSummary.chargedCny ?? 0) + (evalJudge.baseSummary?.chargedCny ?? 0)).toFixed(4))
  evalJudge.reportUri = `models/${evalJudge.orgId}/eval-runs/${evalJudge.id}/report.json`
  db.evalRuns.push(evalJudge)

  // A run that FAILED after its candidate leg had already been charged (#62):
  // the money left the wallet, so the console states what it paid, names the
  // leg it paid for, and marks the row as partly charged. The base leg never
  // ran, so it carries no charge.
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
    error: 'base leg failed at the runtime layer: provisioning timeout (mock seed)',
    stateChangedAt: t - 864e5,
    createdAt: iso(t - 864e5 - 60_000),
    updatedAt: iso(t - 864e5),
  }
  const failedReport = buildEvalReport(evalFailed)
  evalFailed.candidateSummary = failedReport.candidate.summary
  evalFailed.chargedCny = failedReport.candidate.summary.chargedCny
  db.evalRuns.push(evalFailed)

  // A 'single'-mode run (ADR-0050 decision 1): one version, one leg, no baseline —
  // its report answers with a pass rate and a Wilson interval instead of a winner.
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
  evalSingle.report = buildEvalReport(evalSingle)
  evalSingle.candidateSummary = evalSingle.report.candidate.summary
  evalSingle.chargedCny = evalSingle.candidateSummary.chargedCny
  evalSingle.reportUri = `models/${evalSingle.orgId}/eval-runs/${evalSingle.id}/report.json`
  db.evalRuns.push(evalSingle)
}
