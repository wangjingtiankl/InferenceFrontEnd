
import { fail, ok, type Ctx, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import type { EvalLegSummaryRow, EvalQuoteRow, EvalRunRow, EvalScorerRow, EvalTierRow } from '../../rows'
import { bodyObject, notFoundInOrg, requireActiveProject, requireFields, resolveOrg } from '../util'

const EVAL_MAX_EXAMPLES = 200

const EVAL_TIERS: EvalTierRow[] = [
  { id: 'paired-standard', label: 'Standard comparison', mode: 'paired', examplesCount: 100, pointDelta: 0.1, discordantRate: 0.3, alpha: 0.05, power: 0.8 },
  { id: 'single-standard', label: 'Standard pass rate', mode: 'single', examplesCount: 100, targetHalfWidth: 0.1, baselineRate: 0.5, alpha: 0.05, power: 0.8 },
]

function evalQuoteFor(tier: EvalTierRow, samples: number): EvalQuoteRow {
  return {
    priceCents: samples * (tier.mode === 'paired' ? 12 : 6),
    chargedOn: 'run_completion',
    tier,
    samples,
    expectedWallSeconds: samples * 2,
  }
}

function resolveTierQuote(
  ctx: Ctx,
  orgId: string,
  b: Record<string, unknown>,
): { tier: EvalTierRow; quote: EvalQuoteRow } | null {
  const tierId = b.resolutionTierId === undefined ? '' : String(b.resolutionTierId)
  if (!tierId) return null
  const tier = EVAL_TIERS.find((t) => t.id === tierId)
  if (!tier) {
    fail(ctx, 422, 'eval.QUOTE_UNAVAILABLE', `resolution tier '${tierId}' is not offered`)
    return null
  }
  const mode: 'paired' | 'single' = b.mode === 'single' ? 'single' : 'paired'
  if (tier.mode !== mode) {
    fail(ctx, 400, 'core.INVALID_ARGUMENT', 'resolution tier mode does not match run mode')
    return null
  }
  const dataset = ctx.db.datasets.find((d) => d.id === b.datasetId && d.orgId === orgId && !d.deletedAt)
  if (!dataset) {
    fail(ctx, 400, 'eval.DATASET_UNAVAILABLE', 'dataset is unavailable')
    return null
  }
  if (dataset.rowCount <= 0) {
    fail(ctx, 400, 'eval.EMPTY_DATASET', 'dataset has 0 rows')
    return null
  }
  const limit = Number(b.limit)
  const capped = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : EVAL_MAX_EXAMPLES
  const samples = Math.min(dataset.rowCount, capped, EVAL_MAX_EXAMPLES)
  if (samples < tier.examplesCount) {
    fail(ctx, 400, 'core.INVALID_ARGUMENT', 'run evaluates fewer examples than the tier requires')
    return null
  }
  return { tier, quote: evalQuoteFor(tier, samples) }
}

function legSummaryToWire(s: EvalLegSummaryRow | null) {
  if (!s) return null
  return {
    leg: s.leg,
    versionId: s.versionId,
    avgScore: s.avgScore,
    passRate: s.passRate,
    passedCount: s.passedCount,
    totalCount: s.totalCount,
    chargedCny: s.chargedCny,
  }
}

function evalRunToWire(r: EvalRunRow) {
  return {
    id: r.id,
    orgId: r.orgId,
    candidateVersionId: r.candidateVersionId,
    baseVersionId: r.baseVersionId,
    mode: r.mode,
    datasetId: r.datasetId,
    state: r.state,
    scorer: r.scorer,
    examplesCount: r.examplesCount,
    candidateSummary: legSummaryToWire(r.candidateSummary),
    baseSummary: legSummaryToWire(r.baseSummary),
    reportUri: r.reportUri,
    error: r.error,
    errorCode: r.errorCode ?? null,
    projectId: r.projectId ?? null,
    resolutionTierId: r.resolutionTierId ?? null,
    quote: r.quote ?? null,
    chargedCny: r.chargedCny,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }
}

function settledLegsOf(r: EvalRunRow) {
  if (r.quote) return null
  return [
    ...(r.candidateSummary?.chargedCny ? [{ leg: 'candidate' as const, chargedCny: r.candidateSummary.chargedCny }] : []),
    ...(r.baseSummary?.chargedCny ? [{ leg: 'base' as const, chargedCny: r.baseSummary.chargedCny }] : []),
  ]
}

function evalReportToWire(r: EvalRunRow) {
  const report = r.report
  if (!report) return null
  return {
    runId: report.runId,
    datasetId: report.datasetId,
    scorer: report.scorer,
    mode: report.mode,
    candidate: {
      versionId: report.candidate.versionId,
      summary: legSummaryToWire(report.candidate.summary),
      examples: report.candidate.examples,
    },
    ...(report.base
      ? {
          base: {
            versionId: report.base.versionId,
            summary: legSummaryToWire(report.base.summary),
            examples: report.base.examples,
          },
        }
      : {}),
    ...(report.comparison ? { comparison: report.comparison } : {}),
    ...(report.passRateStats ? { passRateStats: report.passRateStats } : {}),
  }
}

function parseScorer(b: Record<string, unknown>): EvalScorerRow | 'invalid' | null {
  const raw = (b.scorer ?? {}) as Record<string, unknown>
  const type = String(raw.type ?? 'exact_match')
  if (type === 'judge') {
    const judgeVersionId = String(raw.judgeVersionId ?? '')
    const rubric = String(raw.rubric ?? '')
    if (!judgeVersionId || !rubric.trim()) return 'invalid'
    return {
      type,
      caseSensitive: raw.caseSensitive === true,
      trimWhitespace: raw.trimWhitespace !== false,
      judgeVersionId,
      rubric,
    }
  }
  if (type !== 'exact_match' && type !== 'contains') return null
  return {
    type,
    caseSensitive: raw.caseSensitive === true,
    trimWhitespace: raw.trimWhitespace !== false,
  }
}

export const mlopsEvalRoutes: Route[] = [
  {
    method: 'GET',
    pattern: '/eval/tiers',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      ok(ctx, 200, { tiers: EVAL_TIERS })
    },
  },
  {
    method: 'POST',
    pattern: '/eval/quote',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['candidateVersionId', 'datasetId', 'resolutionTierId'])) return
      const resolved = resolveTierQuote(ctx, org.orgId, b)
      if (!resolved) return
      ok(ctx, 200, { quote: resolved.quote })
    },
  },
  {
    method: 'POST',
    pattern: '/eval/runs',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['candidateVersionId', 'datasetId'])) return
      const mode: 'paired' | 'single' = b.mode === 'single' ? 'single' : 'paired'
      if (mode === 'single' && b.baseVersionId !== undefined) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'baseVersionId must be absent when mode is single')
        return
      }
      if (mode === 'paired') {
        if (b.baseVersionId === undefined) {
          fail(ctx, 400, 'core.INVALID_ARGUMENT', 'baseVersionId is required when mode is paired')
          return
        }
        if (b.candidateVersionId === b.baseVersionId) {
          fail(ctx, 400, 'core.INVALID_ARGUMENT', 'candidateVersionId and baseVersionId must differ')
          return
        }
      }
      const candidate = ctx.db.versions.find((v) => v.id === b.candidateVersionId && v.orgId === org.orgId)
      if (!candidate) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
      let baseVersionId: string | null = null
      if (mode === 'paired') {
        const base = ctx.db.versions.find((v) => v.id === b.baseVersionId && v.orgId === org.orgId)
        if (!base) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
        baseVersionId = base.id
      }
      const dataset = ctx.db.datasets.find((d) => d.id === b.datasetId && d.orgId === org.orgId && !d.deletedAt)
      if (!dataset) return void notFoundInOrg(ctx, 'training-lifecycle.DATASET_NOT_FOUND', 'Dataset')
      if (dataset.format !== 'jsonl') {
        fail(ctx, 400, 'eval.UNSUPPORTED_DATASET_FORMAT', `eval datasets must be jsonl (got ${dataset.format})`)
        return
      }
      if (dataset.rowCount <= 0) {
        fail(ctx, 400, 'eval.EMPTY_DATASET', 'dataset has 0 rows')
        return
      }
      const scorer = parseScorer(b)
      if (scorer === null) {
        fail(ctx, 400, 'eval.UNSUPPORTED_SCORER', 'scorer.type must be exact_match|contains|judge')
        return
      }
      if (scorer === 'invalid') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'judge scorer requires judgeVersionId + rubric')
        return
      }
      if (scorer.type === 'judge') {
        const judge = ctx.db.versions.find((v) => v.id === scorer.judgeVersionId && v.orgId === org.orgId)
        if (!judge) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
      }
      const limit = Number(b.limit)
      const capped = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : EVAL_MAX_EXAMPLES
      let projectId: string | null = null
      if (b.projectId !== undefined) {
        const project = requireActiveProject(ctx, org.orgId, b.projectId)
        if (!project) return
        projectId = project.id
      }
      const tierQuote = b.resolutionTierId !== undefined ? resolveTierQuote(ctx, org.orgId, b) : null
      if (b.resolutionTierId !== undefined && !tierQuote) return
      const now = isoNow(ctx.db.now)
      const run: EvalRunRow = {
        id: newId('evr'),
        orgId: org.orgId,
        candidateVersionId: String(b.candidateVersionId),
        baseVersionId,
        mode,
        datasetId: String(b.datasetId),
        state: 'queued',
        projectId,
        scorer,
        resolutionTierId: tierQuote?.tier.id ?? null,
        quote: tierQuote?.quote ?? null,
        gpuType: 'A100-80G',
        examplesCount: Math.min(dataset.rowCount, capped),
        candidateSummary: null,
        baseSummary: null,
        chargedCny: null,
        reportUri: null,
        report: null,
        error: null,
        stateChangedAt: ctx.db.now(),
        createdAt: now,
        updatedAt: now,
      }
      ctx.db.evalRuns.push(run)
      ok(ctx, 200, { run: evalRunToWire(run) })
    },
  },
  {
    method: 'GET',
    pattern: '/eval/runs',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const limit = Math.min(100, Number(ctx.query.get('limit') ?? 20) || 20)
      const rows = ctx.db.evalRuns
        .filter((r) => r.orgId === org.orgId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      const runs = rows.slice(0, limit).map(evalRunToWire)
      ok(ctx, 200, { runs, total: rows.length })
    },
  },
  {
    method: 'GET',
    pattern: '/eval/runs/:runId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const run = ctx.db.evalRuns.find((r) => r.id === ctx.params.runId && r.orgId === org.orgId)
      if (!run) return void notFoundInOrg(ctx, 'eval.EVAL_RUN_NOT_FOUND', 'Eval run')
      ok(ctx, 200, { run: evalRunToWire(run), report: evalReportToWire(run), settledLegs: settledLegsOf(run) })
    },
  },
  {
    method: 'GET',
    pattern: '/eval/runs/:runId/export',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const run = ctx.db.evalRuns.find((r) => r.id === ctx.params.runId && r.orgId === org.orgId)
      if (!run) return void notFoundInOrg(ctx, 'eval.EVAL_RUN_NOT_FOUND', 'Eval run')
      if (run.state !== 'completed') {
        fail(ctx, 409, 'eval.EVAL_RUN_NOT_COMPLETED', `Eval run is ${run.state} - only completed runs export`)
        return
      }
      const report = run.report as { comparison?: { winner?: string; delta?: number }; passRateStats?: { passedCount: number; n: number } } | null
      const result = report?.comparison
        ? `${report.comparison.winner} (delta ${report.comparison.delta})`
        : report?.passRateStats
          ? `pass rate ${report.passRateStats.passedCount}/${report.passRateStats.n}`
          : '—'
      const md = [
        `# Eval run ${run.id}`,
        ``,
        `- Candidate: ${run.candidateVersionId}`,
        `- Base: ${run.baseVersionId ?? '— (single-version run)'}`,
        `- Dataset: ${run.datasetId}`,
        `- Scorer: ${JSON.stringify(run.scorer)}`,
        `- Examples: ${run.examplesCount}`,
        `- Result: ${result}`,
        `- **Cost (CNY):** ${run.chargedCny === null ? '—' : run.chargedCny.toFixed(4)}`,
        ``,
        `_Exported ${isoNow(ctx.db.now)}_`,
      ].join('\n')
      ctx.res.statusCode = 200
      ctx.res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
      ctx.res.setHeader('Content-Disposition', `attachment; filename="eval-run-${run.id}.md"`)
      ctx.res.end(md)
    },
  },
]
