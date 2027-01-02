import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ReviewDesk, readMarks, reviewNotes } from './eval/ReviewDesk'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { useLocale } from '@/stores/locale'
import { formatApiError } from '@/lib/api'
import { explainEvalRunError } from '@/lib/error-taxonomy'
import { useOrgQuery } from '@/lib/queries'
import { trainingKeys, fetchTrainingJobs } from '@/lib/resources/training'
import { trainingDatasets } from './eval/lineage'
import { evalsKeys, fetchEvalRun, exportEvalRun } from '@/lib/resources/evals'
import { useModelIdByVersion } from '@/lib/useModelIdByVersion'
import { useVersionModelDisplay } from '@/lib/modelDisplay'
import { formatDateLocale, shortId } from '@/lib/unwrap'
import { formatCount, formatPrice, formatScore } from '@/lib/format'
import { EVAL_POLL_MS } from '@/lib/constants'
import { isEvalActive } from '@/lib/states'
import { isPartiallyChargedEvalRun } from '@/lib/evalCharge'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ChevronLeft } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { ListError, ListSkeleton } from '@/components/ui/list-row'
import { CopyableId } from '@/components/CopyableId'
import { DetailList, type DetailItem } from '@/components/DetailList'
import { JsonViewer } from '@/components/JsonViewer'
import { useToast } from '@/components/ui/toast'
import { Table, type Column } from '@/components/ui/table'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { ExampleDiffDrawer, type ExampleDiffRow } from './eval/ExampleDiffDrawer'
import { classifyExample, summarizePairedExamples } from './eval/exampleVerdict'
import { compareOutputUrl, deployVersionUrl, projectSuffix } from './training/outputLinks'
import type { EvalExampleScore, EvalLegReport, EvalRun, EvalSettledLeg } from '@/types/api'

function pct(value: number | undefined): string {
  return value === undefined ? '—' : `${(value * 100).toFixed(1)}%`
}

function VersionIdValue({ display, id }: { display?: string; id?: string | null }) {
  const copyable = <CopyableId id={id} len={12} />
  if (!display) return copyable
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span>{display}</span>
      {copyable}
    </span>
  )
}

export function EvalDetail() {
  const { runId } = useParams<{ runId: string }>()
  const org = useOrg(s => s.activeOrgId)
  return <Report key={`${org}:${runId}`} />
}

function Report() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const orgGuard = useOrgGuard({ titleKey: 'common.noOrgTitle' })
  const { runId } = useParams<{ runId: string }>()
  const review = useRef<HTMLDivElement>(null)
  const { toast } = useToast()
  const navigate = useNavigate()

  const runQ = useOrgQuery(evalsKeys.run(runId ?? ''), (orgId) => fetchEvalRun(orgId, runId ?? ''), {
    enabled: !!runId,
    pollWhile: (data) => (data?.run.state ? isEvalActive(data.run.state) : false),
    pollMs: EVAL_POLL_MS,
  })

  const snapshotRun = runQ.data?.run
  const comparisonWinner = runQ.data?.report?.comparison?.winner
  const winningVersionId =
    snapshotRun?.state === 'completed' && comparisonWinner === 'candidate'
      ? snapshotRun.candidateVersionId
      : snapshotRun?.state === 'completed' && comparisonWinner === 'base' && snapshotRun.baseVersionId
        ? snapshotRun.baseVersionId
        : null
  const winningModelId = useModelIdByVersion(winningVersionId)
  const versionDisplayMap = useVersionModelDisplay([snapshotRun?.candidateVersionId, snapshotRun?.baseVersionId])
  const training = useOrgQuery(trainingKeys.jobs, id => fetchTrainingJobs(id), { enabled: snapshotRun?.state === 'completed' })
  const seen = snapshotRun && trainingDatasets(training.data?.jobs, snapshotRun.candidateVersionId, snapshotRun.baseVersionId).has(snapshotRun.datasetId)
  const overlapUnknown = training.isError

  const [exporting, setExporting] = useState(false)
  function prepareRetry(run: EvalRun) {
    navigate(`/eval?new=1&retry=${encodeURIComponent(run.id)}${projectSuffix(run)}`)
  }
  function verdictRetry(run: EvalRun) {
    if ((seen || overlapUnknown) && run.baseVersionId) navigate(compareOutputUrl(run.candidateVersionId, run.baseVersionId, run))
    else prepareRetry(run)
  }
  const [marksTick, setMarksTick] = useState(0)
  const [rowFilter, setRowFilter] = useState<'all' | 'failed' | 'improved' | 'regressed' | 'tied' | 'diff'>('all')
  const [activeExamplePos, setActiveExamplePos] = useState<number | null>(null)
  const [selectedPos, setSelectedPos] = useState(0)
  async function handleExport(run: EvalRun) {
    if (!activeOrgId) return
    setExporting(true)
    try {
      const markdown = await exportEvalRun(activeOrgId, run.id)
      const notes = reviewNotes(readMarks(activeOrgId, run.id), allExampleRows, run.datasetId, t)
      const source = `\n\n${run.datasetId} · ${seen ? t('studio.overlap') : t('studio.unverified')}\n`
      const blob = new Blob([markdown, source, notes], { type: 'text/markdown;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `eval-run-${run.id}.md`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) { toast({ variant: 'error', title: t('eval.toast.exportFailed'), description: formatApiError(e, t('eval.toast.exportFailed')) }) } finally { setExporting(false) }
  }

  if (orgGuard.state !== 'ready') return <BlueprintShell>{orgGuard.node}</BlueprintShell>
  if (!runId) {
    return (
      <BlueprintShell>
        <EmptyState title={t('eval.detail.notFoundTitle')} action={<Link to="/eval" className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('eval.detail.backToList')}</Link>} />
      </BlueprintShell>
    )
  }

  const run = runQ.data?.run
  const report = runQ.data?.report ?? null
  const settledLegs = runQ.data?.settledLegs ?? null
  const cmp = report?.comparison
  const spread = report?.passRateStats
  const examplesTitleKey = report?.base ? 'eval.report.examplesTitle' : 'eval.report.examplesTitleSingle'

  const candidateDisplay = run ? versionDisplayMap.get(run.candidateVersionId) : undefined
  const baseDisplay = run?.baseVersionId ? versionDisplayMap.get(run.baseVersionId) : undefined

  const metaItems: DetailItem[] = []
  if (run) {
    const candidateDisplay = versionDisplayMap.get(run.candidateVersionId)
    const baseDisplay = run.baseVersionId ? versionDisplayMap.get(run.baseVersionId) : undefined
    metaItems.push(
      { key: 'candidate', label: t('eval.list.candidate'), value: <VersionIdValue display={candidateDisplay} id={run.candidateVersionId} /> },
      { key: 'base', label: t('eval.list.base'), value: <VersionIdValue display={baseDisplay} id={run.baseVersionId} /> },
      { key: 'dataset', label: t('eval.list.dataset'), value: <CopyableId id={run.datasetId} len={12} /> },
      { key: 'scorer', label: t('eval.scorerTypeLabel'), value: t(`eval.scorers.${run.scorer.type}`, { defaultValue: run.scorer.type }) },
    )
    if (run.scorer.type === 'judge') {
      metaItems.push(
        { key: 'judge', label: t('eval.judgeVersionLabel'), value: <CopyableId id={run.scorer.judgeVersionId} len={12} /> },
        { key: 'rubric', label: t('eval.rubricLabel'), value: run.scorer.rubric },
      )
    } else {
      metaItems.push(
        { key: 'caseSensitive', label: t('eval.submit.caseSensitive'), value: run.scorer.caseSensitive ? t('common.yes') : t('common.no') },
        { key: 'trimWhitespace', label: t('eval.submit.trimWhitespace'), value: run.scorer.trimWhitespace ? t('common.yes') : t('common.no') },
      )
    }
    metaItems.push(
      { key: 'examples', label: t('eval.detail.examplesLabel'), value: formatCount(run.examplesCount, locale) },
      ...(run.quote
        ? [
            {
              key: 'quote',
              label: t('eval.detail.quoteLabel'),
              value: (
                <span className="inline-flex flex-wrap items-center gap-2">
                  <span className="font-mono tabular-nums">{formatPrice(run.quote.priceCents / 100, { locale })}</span>
                  <span className="text-enterprise-muted">{t(run.quote.chargedOn === 'reserved_window' ? 'eval.detail.quoteChargedOnReserved' : 'eval.detail.quoteChargedOnCompletion')}</span>
                  {run.quote.tier ? <span className="text-enterprise-muted">{run.quote.tier.label}</span> : null}
                </span>
              ),
            } satisfies DetailItem,
          ]
        : []),
      { key: 'fee', label: t('eval.detail.feeLabel'), value: run.chargedCny === null ? '—' : formatPrice(run.chargedCny, { locale }) },
      { key: 'created', label: t('eval.detail.createdLabel'), value: formatDateLocale(run.createdAt, locale) },
    )
  }

  const baseByIndex = report?.base && new Map<number, EvalExampleScore>()
  if (report?.base && baseByIndex) {
    for (const example of report.base.examples) baseByIndex.set(example.index, example)
  }
  const allExampleRows: ExampleDiffRow[] = report
    ? report.candidate.examples.map(c => ({ index: c.index, input: c.input, expected: c.expected, candidate: c, base: baseByIndex?.get(c.index) }))
    : []
  const failedCount = allExampleRows.filter((r) => r.candidate.score !== 1).length
  const pairedSummary = summarizePairedExamples(
    allExampleRows.map((r) => ({ candidateScore: r.candidate.score, baseScore: r.base?.score })),
  )
  const diffCount = pairedSummary.improved + pairedSummary.regressed
  const criticalMarkCount = activeOrgId && runId ? Object.values(readMarks(activeOrgId, runId)).filter((v) => v === 'critical').length : 0
  void marksTick
  const holdOverridesWin = criticalMarkCount > 0 && !!cmp && cmp.winner === 'candidate' && cmp.stats?.significant !== false && !seen && !overlapUnknown && pairedSummary.usable > 0
  const acceptanceKey = overlapUnknown
    ? 'eval.acceptance.unknown'
    : seen
    ? 'eval.acceptance.fitOnly'
    : !cmp
      ? 'eval.acceptance.single'
      : pairedSummary.usable === 0
        ? 'eval.acceptance.none'
        : cmp.stats?.significant === false
          ? 'eval.acceptance.uncertain'
          : cmp.winner === 'base'
            ? 'eval.acceptance.baseBetter'
            : cmp.winner === 'tie'
              ? 'eval.acceptance.tie'
              : holdOverridesWin
                ? 'eval.acceptance.businessHold'
                : 'eval.acceptance.reviewBeforeAccept'
  const truncatedCount = allExampleRows.filter((r) => r.candidate.truncated || r.base?.truncated).length

  function selectFilter(filter: typeof rowFilter) {
    setRowFilter(filter)
    setSelectedPos(0)
    setActiveExamplePos(null)
    requestAnimationFrame(() => {
      review.current?.focus({ preventScroll: true })
      review.current?.scrollIntoView?.({ block: 'start' })
    })
  }

  const exampleRows = rowFilter === 'all' ? allExampleRows : allExampleRows.filter((row) => {
    const verdict = classifyExample(row.candidate.score, row.base?.score)
    if (rowFilter === 'failed') return row.candidate.score !== 1
    if (rowFilter === 'improved') return verdict === 'improved'
    if (rowFilter === 'regressed') return verdict === 'regressed'
    if (rowFilter === 'tied') return verdict === 'tied'
    if (rowFilter === 'diff') return verdict === 'improved' || verdict === 'regressed'
    return true
  })

  const selectedIndex = exampleRows.length > 0 ? Math.min(selectedPos, exampleRows.length - 1) : -1
  const selectedRow = selectedIndex >= 0 ? exampleRows[selectedIndex] : undefined

  const legCards: Array<{ leg: 'candidate' | 'base'; data: EvalLegReport }> = report
    ? [{ leg: 'candidate', data: report.candidate }, ...(report.base ? [{ leg: 'base' as const, data: report.base }] : [])]
    : []

  const settledLegColumns: Array<Column<EvalSettledLeg>> = [
    { id: 'leg', header: t('eval.detail.settledLegsLeg'), cell: (row) => <span className="font-mono text-xs">{t(`eval.report.${row.leg}Leg`)}</span> },
    { id: 'charged', header: t('common.labels.cost'), cell: (row) => <span className="font-mono tabular-nums">{formatPrice(row.chargedCny, { locale })}</span> },
  ]

  return (
    <BlueprintShell className="2xl:max-w-none">
      <div className="workflow-detail">
        <div className="workflow-title flex flex-wrap items-center gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-2.5">
          <Link to="/eval" aria-label={t('eval.detail.backToList')} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-control border border-enterprise-border bg-enterprise-surface px-3 text-sm font-medium tabular-nums text-enterprise-muted hover:border-enterprise-dim hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"><ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />{t('eval.detail.backToList')}</Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="min-w-0 truncate text-lg font-bold leading-tight tracking-tight text-enterprise-text">
                {run?.state === 'completed' && report?.base ? t('eval.report.comparisonTitle') : run && candidateDisplay
                  ? baseDisplay
                    ? t('eval.list.runTitle', { candidate: candidateDisplay, base: baseDisplay })
                    : t('eval.list.runTitleSingle', { candidate: candidateDisplay })
                  : shortId(run?.id ?? runId)}
              </h1>
              <CopyableId id={run?.id ?? runId} len={16} />
            </div>
          </div>
          {run ? (
            <Badge variant={stateBadge(run.state)} className="whitespace-nowrap font-mono text-xs tabular-nums" title={run.state}>
              {humanStateLabel(run.state, { t, domain: 'eval' }).label}
            </Badge>
          ) : null}
          {run && isPartiallyChargedEvalRun(run) ? (
            <Badge variant="warning" className="whitespace-nowrap text-xs">{t('eval.detail.partiallyCharged')}</Badge>
          ) : null}
          {run ? (
            <span className="ml-auto inline-flex flex-wrap items-center gap-2">
              {run.projectId && <Link className="text-sm text-enterprise-indigo" to={`/projects/${encodeURIComponent(run.projectId)}`}>{t('eval.outcome.project')}</Link>}
              {run.state === 'completed' && winningVersionId && !training.isLoading && !seen && !overlapUnknown && pairedSummary.usable > 0 && cmp?.stats?.significant !== false ? (
                <Link
                  to={deployVersionUrl(winningModelId, winningVersionId, run)}
                  className="inline-flex min-h-9 items-center rounded-control border border-enterprise-border px-3 text-sm text-enterprise-indigo hover:bg-enterprise-raised"
                >
                  {t('consoleUx.handoff.deployWinner')}
                </Link>
              ) : null}
              {run.state === 'failed' ? (
                <Button type="button" size="sm" onClick={() => prepareRetry(run)}>
                  {t('eval.detail.rerun')}
                </Button>
              ) : null}
              {run.state === 'completed' ? (
                <Button type="button" size="sm" variant="outline" onClick={() => handleExport(run)} loading={exporting}>
                  {t('eval.detail.export')}
                </Button>
              ) : null}
            </span>
          ) : null}
        </div>

        {runQ.isLoading ? (
          <div className="p-4"><ListSkeleton count={3} /></div>
        ) : runQ.isError ? (
          <div className="p-4">
            <ListError message={formatApiError(runQ.error, t('eval.detail.failedTitle'))} onRetry={() => runQ.refetch()} />
          </div>
        ) : run ? (
          <>
            {run.state === 'completed' && report ? (
              <div className="eval-verdict bg-enterprise-surface px-4 py-3">
                <p className="text-xs font-medium tracking-tight text-enterprise-muted">{t('eval.acceptance.label')}</p>
                {training.isLoading ? (
                  <p className="mt-1 text-xs text-enterprise-muted">{t('studio.unverified')}</p>
                ) : (
                  <>
                    <h2 className={seen || holdOverridesWin ? 'mt-1 text-base font-semibold text-enterprise-danger' : 'mt-1 text-base font-semibold text-enterprise-text'}>{t(acceptanceKey)}</h2>
                    {seen ? <p className="mt-1 text-xs text-enterprise-muted">{t('studio.overlap')}</p> : null}
                    {(seen || overlapUnknown) && run.baseVersionId ? (
                      <Link
                        to={compareOutputUrl(run.candidateVersionId, run.baseVersionId, run)}
                        className="mt-2 inline-flex h-8 items-center rounded-control bg-enterprise-indigo px-3.5 text-xs font-medium text-enterprise-on-accent hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                      >
                        {t('eval.acceptance.retestIndependent')}
                      </Link>
                    ) : null}
                  </>
                )}
                {cmp ? (
                  <>
                    <div className="eval-headline">
                      <p className="text-sm text-enterprise-muted">{pairedSummary.usable === 0 ? t('eval.outcome.insufficient') : seen || overlapUnknown ? t('eval.outcome.fitOnlyNote') : cmp.stats?.significant === false ? t('eval.outcome.uncertain') : holdOverridesWin ? t('eval.outcome.businessHold') : t(`eval.verdict.headline.${cmp.winner}`)}</p>
                      <span>{t('eval.detail.feeLabel')} <strong>{run.chargedCny == null ? '—' : formatPrice(run.chargedCny, { locale })}</strong></span>
                    </div>
                    {pairedSummary.usable > 0 && <p className="my-3 text-base font-semibold" role="status">
                      {t('studio.balance', { net: pairedSummary.net, lost: pairedSummary.regressed, total: pairedSummary.usable })}
                    </p>}
                    <div className="eval-results">
                      {legCards.map(({ leg, data: { summary, versionId } }) => (
                        <div key={leg}>
                          <h3>{t(`eval.report.${leg}Leg`)} · {versionDisplayMap.get(versionId) ?? versionId}</h3>
                          <div><strong>{summary.totalCount ? pct(summary.passRate) : '—'}</strong> {t('eval.report.passRate')} · {formatCount(summary.passedCount, locale)}/{formatCount(summary.totalCount, locale)}</div>
                          <p>{t('eval.report.avgScore')} {summary.totalCount ? formatScore(summary.avgScore) : '—'}{summary.chargedCny != null && ` · ${t('common.labels.cost')} ${formatPrice(summary.chargedCny, { locale })}`}</p>
                        </div>
                      ))}
                      <div>
                        <h3>{t('eval.report.deltaLabel')}</h3>
                        <strong className={cmp.delta < 0 ? 'text-enterprise-danger' : 'text-enterprise-text'}>{pairedSummary.usable === 0 ? '—' : `${cmp.delta > 0 ? '+' : ''}${formatScore(cmp.delta)}`}</strong>
                        <p>{t('eval.report.deltaDesc')}</p>
                      </div>
                    </div>
                    {pairedSummary.usable > 0 && <p className="eval-caution">{cmp.stats?.measurement || t('eval.outcome.legacy')}</p>}
                    {pairedSummary.usable === 0 ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-enterprise-muted">
                        <span>{t('eval.outcome.none')}</span>
                        <Button type="button" size="sm" variant="outline" onClick={() => verdictRetry(run)}>
                          {t('eval.detail.rerun')}
                        </Button>
                      </div>
                    ) : seen || overlapUnknown ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-enterprise-muted">
                        {pairedSummary.regressed > 0 ? (
                          <Button type="button" size="sm" variant="outline" onClick={() => selectFilter('regressed')}>
                            {t('eval.outcome.reviewRegressed')}
                          </Button>
                        ) : null}
                      </div>
                    ) : cmp.winner === 'tie' || cmp.stats?.significant === false ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-enterprise-muted">
                        <span>{t('eval.outcome.tie')}</span>
                        {pairedSummary.regressed > 0 ? (
                          <Button type="button" size="sm" variant="outline" onClick={() => selectFilter('regressed')}>
                            {t('eval.outcome.reviewRegressed')}
                          </Button>
                        ) : null}
                        <Button type="button" size="sm" variant="outline" onClick={() => verdictRetry(run)}>
                          {t('eval.detail.rerun')}
                        </Button>
                      </div>
                    ) : cmp.winner === 'base' ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-enterprise-muted">
                        <span>{t('eval.outcome.base')}</span>
                        {pairedSummary.regressed > 0 ? (
                          <Button type="button" size="sm" variant="outline" onClick={() => selectFilter('regressed')}>
                            {t('eval.outcome.reviewRegressed')}
                          </Button>
                        ) : null}
                        <Link to={`/training?new=1${projectSuffix(run)}`} className="text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
                          {t('eval.outcome.improveTraining')}
                        </Link>
                      </div>
                    ) : (
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-enterprise-muted">
                        <span>{holdOverridesWin ? t('eval.outcome.businessHold') : t('eval.outcome.candidate')}</span>
                        {pairedSummary.regressed > 0 && <Button type="button" size="sm" variant="outline" onClick={() => selectFilter('regressed')}>
                          {t('eval.outcome.reviewRegressed')}
                        </Button>}
                      </div>
                    )}
                    {criticalMarkCount > 0 && !holdOverridesWin ? <p className="mt-2 text-xs text-enterprise-danger" role="status">{t('eval.outcome.businessHold')}</p> : null}
                  </>
                ) : (
                  <>
                    <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h2 className="text-xl font-bold tracking-tight text-enterprise-text">
                        {t('eval.verdict.passRateTitle', { rate: report.candidate.summary.totalCount ? pct(report.candidate.summary.passRate) : '—' })}
                      </h2>
                      <Badge variant="secondary" className="px-1.5 py-0">{t('eval.verdict.modeSingle')}</Badge>
                    </div>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-enterprise-text">
                      {formatCount(report.candidate.summary.passedCount, locale)}
                      <span className="text-enterprise-muted">/</span>
                      {formatCount(report.candidate.summary.totalCount, locale)}
                    </p>
                    <p className="eval-caution">{t('eval.report.avgScore')} {report.candidate.summary.totalCount ? formatScore(report.candidate.summary.avgScore) : '—'} · {t('eval.detail.feeLabel')} {run.chargedCny == null ? '—' : formatPrice(run.chargedCny, { locale })}</p>
                    {spread && <p className="eval-caution">
                      {t('eval.report.intervalLabel')} {pct(spread.interval[0])} – {pct(spread.interval[1])} · {t('eval.report.scoredOf', { n: formatCount(spread.n, locale), requested: formatCount(spread.requestedExamples, locale) })} · {spread.measurement}
                    </p>}
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-enterprise-muted">
                      <span>{t('eval.outcome.single')}</span>
                      {criticalMarkCount > 0 ? <span className="text-enterprise-danger">{t('eval.outcome.businessHold')}</span> : null}
                      <Button type="button" size="sm" variant="outline" onClick={() => verdictRetry(run)}>
                        {t('eval.detail.rerun')}
                      </Button>
                    </div>
                  </>
                )}
                {run.scorer.type === 'judge' ? <p className="mt-1.5 text-xs text-enterprise-muted">{t('eval.verdict.judgeNote')}</p> : null}
              </div>
            ) : null}

            {run.state === 'queued' || run.state === 'running' ? (
              <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
                <BlueprintGridCell className="bg-enterprise-surface p-6">
                  <div className="flex flex-col items-center gap-3 py-6 text-center" role="status" aria-live="polite" aria-busy="true">
                    <div className="h-8 w-8 rounded-full border-2 border-enterprise-border border-t-enterprise-indigo motion-safe:animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    <p className="text-sm font-medium text-enterprise-text">{t('eval.detail.evaluatingTitle')}</p>
                    <p className="max-w-[60ch] text-xs leading-5 text-enterprise-muted">{t('eval.detail.evaluatingDesc')}</p>
                    <div className="mt-2 grid w-full max-w-[560px] gap-3 md:grid-cols-2">
                      {(run.mode === 'paired' ? (['candidate', 'base'] as const) : (['candidate'] as const)).map((leg) => (
                        <div key={leg} className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-4">
                          <p className="text-xs font-medium tracking-tight text-enterprise-muted">{t(`eval.report.${leg}Leg`)}</p>
                          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-enterprise-subtle">—</p>
                          <p className="text-xs text-enterprise-subtle">{t('eval.report.avgScorePlaceholder')}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </BlueprintGridCell>
              </BlueprintGrid>
            ) : null}

            {run.state === 'failed' ? (
              <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
                <BlueprintGridCell className="bg-enterprise-surface p-6">
                  <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-4">
                    <p className="text-sm font-medium text-enterprise-danger">{t('eval.detail.failedTitle')}</p>
                    <p className="mt-1 break-all text-xs leading-5 text-enterprise-danger">
                      {explainEvalRunError(run.errorCode, t, t('eval.runErrors.UNKNOWN_FAILURE'))}
                    </p>
                    {run.errorCode ? (
                      <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-enterprise-muted">
                        <span>{t('eval.detail.errorCodeLabel')}</span>
                        <span className="select-all font-mono text-enterprise-danger">{run.errorCode}</span>
                      </p>
                    ) : null}
                    <p className="mt-2 text-xs leading-4 text-enterprise-muted">
                      {settledLegs && settledLegs.length > 0 ? t('eval.detail.failedDesc') : t('eval.detail.failedDescTerminal')}
                    </p>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button type="button" onClick={() => prepareRetry(run)}>
                      {t('eval.detail.rerun')} <span aria-hidden="true" className="ml-1">→</span>
                    </Button>
                    <Link to="/eval" className="inline-flex min-h-9 items-center rounded-control border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">
                      {t('eval.detail.backToList')}
                    </Link>
                  </div>
                </BlueprintGridCell>
              </BlueprintGrid>
            ) : null}

            {run.state === 'completed' && report ? (
              <>
                  {report.base ? (
                  <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
                    <BlueprintGridCell className="bg-enterprise-surface p-4">
                      <div className="space-y-2.5" aria-live="polite">
                        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('eval.report.filterLabel')}>
                          {([
                            { id: 'improved' as const, count: pairedSummary.improved, labelKey: 'eval.report.pairedImproved', textClass: 'text-enterprise-success' },
                            { id: 'tied' as const, count: pairedSummary.tied, labelKey: 'eval.report.pairedTied', textClass: 'text-enterprise-text' },
                            { id: 'regressed' as const, count: pairedSummary.regressed, labelKey: 'eval.report.pairedRegressed', textClass: 'text-enterprise-danger' },
                          ]).map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              aria-pressed={rowFilter === s.id}
                              onClick={() => selectFilter(rowFilter === s.id ? 'all' : s.id)}
                              disabled={s.count === 0}
                              className={`inline-flex min-h-8 items-center gap-1.5 rounded-control border px-3 text-sm transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${rowFilter === s.id ? 'border-enterprise-indigo bg-enterprise-indigo text-enterprise-on-accent' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:text-enterprise-text'}`}
                            >
                              <b className={`font-mono text-base tabular-nums ${rowFilter === s.id ? '' : s.textClass}`}>{formatCount(s.count, locale)}</b>
                              <span>{t(s.labelKey)}</span>
                            </button>
                          ))}
                        </div>
                        {pairedSummary.usable > 0 ? (
                          <div className="flex h-2 w-full overflow-hidden border border-enterprise-border" aria-hidden="true">
                            <span className="h-full bg-enterprise-success" style={{ width: `${(pairedSummary.improved / pairedSummary.usable) * 100}%` }} />
                            <span className="h-full bg-enterprise-dim" style={{ width: `${(pairedSummary.tied / pairedSummary.usable) * 100}%` }} />
                            <span className="h-full bg-enterprise-danger" style={{ width: `${(pairedSummary.regressed / pairedSummary.usable) * 100}%` }} />
                          </div>
                        ) : null}
                        <p className="text-xs leading-4 text-enterprise-muted">
                          {cmp?.stats
                            ? t('eval.report.pairedUsable', { count: formatCount(pairedSummary.usable, locale), requested: formatCount(cmp.stats.requestedExamples, locale) })
                            : t('eval.report.pairedUsableOnly', { count: formatCount(pairedSummary.usable, locale) })}
                        </p>
                        <p className="text-xs leading-4 text-enterprise-muted">{t('eval.report.pairedSameSet')}</p>
                        {pairedSummary.usable < Math.max(report.candidate.summary.totalCount, report.base.summary.totalCount, cmp?.stats?.requestedExamples ?? run.examplesCount) && (
                          <p className="text-sm text-enterprise-warning">{t('eval.outcome.partial')}</p>
                        )}
                        {rowFilter !== 'all' && <Button type="button" size="sm" variant="outline" onClick={() => selectFilter('all')}>{t('eval.outcome.reset')}</Button>}
                        <Link
                          to={`/datasets?new=1${run.projectId ? `&projectId=${encodeURIComponent(run.projectId)}` : ''}`}
                          className="inline-flex h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3.5 text-xs font-medium text-enterprise-muted hover:border-enterprise-dim hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                        >
                          {t('eval.detail.returnToData')}
                        </Link>
                      </div>
                    </BlueprintGridCell>
                  </BlueprintGrid>
                  ) : null}

                <div ref={review} tabIndex={-1} className="scroll-mt-24 bg-enterprise-surface p-4 focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-base font-semibold text-enterprise-text">{t(examplesTitleKey)}</h2>
                        {report?.base ? <span className="text-xs text-enterprise-subtle">{t('eval.report.examplesHint')}</span> : null}
                      </div>
                      <div className="mb-3 flex flex-wrap items-center gap-1.5" role="group" aria-label={t('eval.report.filterLabel')}>
                        {(
                          [
                            { id: 'all', label: t('eval.report.filter.all'), count: allExampleRows.length },
                            { id: 'failed', label: t('eval.report.filter.failed'), count: failedCount },
                            ...(report?.base
                              ? [
                                  { id: 'improved' as const, label: t('consoleUx.eval.filterImproved'), count: pairedSummary.improved },
                                  { id: 'tied' as const, label: t('consoleUx.eval.filterTied'), count: pairedSummary.tied },
                                  { id: 'regressed' as const, label: t('consoleUx.eval.filterRegressed'), count: pairedSummary.regressed },
                                  { id: 'diff' as const, label: t('eval.report.filter.diff'), count: diffCount },
                                ]
                              : []),
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            aria-pressed={rowFilter === f.id}
                            onClick={() => selectFilter(f.id)}
                            className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${rowFilter === f.id ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:text-enterprise-text'}`}
                          >
                            <span>{f.label}</span>
                            <span className={`font-mono text-eyebrow ${rowFilter === f.id ? 'text-white/80' : 'text-enterprise-subtle'}`}>{f.count}</span>
                          </button>
                        ))}
                        <span className="ml-auto font-mono text-xs text-enterprise-muted">
                          {formatCount(exampleRows.length, locale)} / {formatCount(allExampleRows.length, locale)}
                        </span>
                      </div>
                      {truncatedCount > 0 ? (
                        <p className="text-xs leading-4 text-enterprise-muted">{t('eval.report.truncatedNote', { count: formatCount(truncatedCount, locale) })}</p>
                      ) : null}
                      {activeOrgId && <ReviewDesk
                          onMarksChange={() => setMarksTick((x) => x + 1)} key={`${activeOrgId}:${run.id}`} orgId={activeOrgId} runId={run.id}
                        rows={exampleRows} selected={selectedRow} position={selectedIndex} select={setSelectedPos} inspect={setActiveExamplePos} />}
                    </div>
                </div>
              </>
            ) : null}

            <div className="border-b border-enterprise-border bg-enterprise-bg px-4 py-1">
              <DetailList items={metaItems} />
            </div>

            {settledLegs && (settledLegs.length > 0 || run.state === 'failed') ? (
              <div className="border-b border-enterprise-border bg-enterprise-bg px-4 py-4">
                <h2 className="text-sm font-semibold text-enterprise-text">{t('eval.detail.settledLegsTitle')}</h2>
                {settledLegs.length === 0 ? (
                  <p className="mt-1 text-xs text-enterprise-muted">{t('eval.detail.settledLegsEmpty')}</p>
                ) : (
                  <div className="mt-2">
                    <Table<EvalSettledLeg> caption={t('eval.detail.settledLegsTitle')} ariaLabel={t('eval.detail.settledLegsTitle')} columns={settledLegColumns} data={settledLegs} density="compact" getRowId={(row) => row.leg} emptyText={t('eval.detail.settledLegsEmpty')} />
                  </div>
                )}
              </div>
            ) : null}
            <div className="px-0 py-2">
              <JsonViewer data={runQ.data} title={t('common.rawPayload')} variant="reference" />
            </div>
          </>
        ) : (
          <EmptyState illustration="search" title={t('eval.detail.notFoundTitle')} description={t('eval.detail.notFoundDesc')} action={<Link to="/eval" className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('eval.detail.backToList')}</Link>} />
        )}
      </div>

      <ExampleDiffDrawer rows={exampleRows} activePos={activeExamplePos} onSelectPos={setActiveExamplePos} onClose={() => setActiveExamplePos(null)} />
    </BlueprintShell>
  )
}
