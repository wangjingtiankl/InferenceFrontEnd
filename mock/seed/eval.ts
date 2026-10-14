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
    orgId: 'org_acme000000000000000000',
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
  evalCompleted.reportUri = `models/${evalCompleted.orgId}/eval-runs/${evalCompleted.id}/report.json`
  db.evalRuns.push(evalCompleted)

  // A judge-scored completed run (issue 14) — same legs as the contains run so
  // the demo shows both scorer types on the same comparison; newest row.
  const evalJudge: EvalRunRow = {
    id: 'evr_judgedemo00000000000',
    orgId: 'org_acme000000000000000000',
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
  evalJudge.reportUri = `models/${evalJudge.orgId}/eval-runs/${evalJudge.id}/report.json`
  db.evalRuns.push(evalJudge)

  db.evalRuns.push({
    id: 'evr_faileddemo00000000000',
    orgId: 'org_acme000000000000000000',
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
    reportUri: null,
    report: null,
    error: 'candidate leg failed at the runtime layer: provisioning timeout — no GPU capacity (mock seed)',
    stateChangedAt: t - 864e5,
    createdAt: iso(t - 864e5 - 60_000),
    updatedAt: iso(t - 864e5),
  })

  // A 'single'-mode run (ADR-0050 decision 1): one version, one leg, no baseline —
  // its report answers with a pass rate and a Wilson interval instead of a winner.
  const evalSingle: EvalRunRow = {
    id: 'evr_singledemo0000000000',
    orgId: 'org_acme000000000000000000',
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
    reportUri: null,
    report: null,
    error: null,
    stateChangedAt: t - 6 * 3600_000,
    createdAt: iso(t - 6 * 3600_000 - 60_000),
    updatedAt: iso(t - 6 * 3600_000),
  }
  evalSingle.report = buildEvalReport(evalSingle)
  evalSingle.candidateSummary = evalSingle.report.candidate.summary
  evalSingle.reportUri = `models/${evalSingle.orgId}/eval-runs/${evalSingle.id}/report.json`
  db.evalRuns.push(evalSingle)
}
