import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { useLocale } from '@/stores/locale'
import { formatApiError } from '@/lib/api'
import { explainEvalRunError } from '@/lib/error-taxonomy'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { evalsKeys, fetchEvalRun, createEvalRun, exportEvalRun } from '@/lib/resources/evals'
import { useModelIdByVersion } from '@/lib/useModelIdByVersion'
import { useVersionModelDisplay } from '@/lib/modelDisplay'
import { formatDateLocale, shortId } from '@/lib/unwrap'
import { formatCount, formatPrice } from '@/lib/format'
import { EVAL_POLL_MS } from '@/lib/constants'
import { isEvalActive } from '@/lib/states'
import { isPartiallyChargedEvalRun } from '@/lib/evalCharge'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ChevronLeft, ChevronRight } from 'lucide-react'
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
import type { EvalExampleScore, EvalLegReport, EvalRun, EvalSettledLeg } from '@/types/api'

function scoreCell(score: EvalExampleScore, t: (k: string, o?: Record<string, unknown>) => string): React.ReactNode {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <Badge variant={score.score === 1 ? 'success' : 'danger'} className="shrink-0 whitespace-nowrap px-1.5 py-0 text-[11px]" title={score.detail}>
        {score.score === 1 ? '✓1' : '✗0'}
      </Badge>
      <span className="min-w-0 max-w-[150px] truncate text-enterprise-muted" title={score.actual}>
        {score.actual || t('eval.report.emptyActual')}
      </span>
    </span>
  )
}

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
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const orgGuard = useOrgGuard({ titleKey: 'common.noOrgTitle' })
  const { runId } = useParams<{ runId: string }>()
  const qc = useQueryClient()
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

  const rerun = useOrgMutation(
    (orgId, run: EvalRun) =>
      createEvalRun(orgId, {
        candidateVersionId: run.candidateVersionId,
        ...(run.baseVersionId ? { baseVersionId: run.baseVersionId } : {}),
        mode: run.mode,
        datasetId: run.datasetId,
        scorer: run.scorer,
        ...(run.resolutionTierId ? { resolutionTierId: run.resolutionTierId } : {}),
        ...(run.projectId ? { projectId: run.projectId } : {}),
      }),
    {
      onSuccess: (run) => {
        void qc.invalidateQueries({ queryKey: evalsKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('eval.toast.submittedTitle'), description: t('eval.toast.submittedDesc', { examples: run.examplesCount }) })
        navigate(`/eval/${run.id}`)
      },
      onError: (e) => toast({ variant: 'error', title: t('eval.toast.rerunFailed'), description: formatApiError(e, t('eval.toast.rerunFailed')) }),
    },
  )

  const [exporting, setExporting] = useState(false)
  const [rowFilter, setRowFilter] = useState<'all' | 'failed' | 'improved' | 'regressed' | 'tied' | 'diff'>('all')
  const [activeExamplePos, setActiveExamplePos] = useState<number | null>(null)
  const [selectedPos, setSelectedPos] = useState(0)
  async function handleExport(run: EvalRun) {
    if (!activeOrgId) return
    setExporting(true)
    try {
      const markdown = await exportEvalRun(activeOrgId, run.id)
      const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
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

  const allExampleRows: ExampleDiffRow[] = report
    ? report.candidate.examples.map((c, i) => ({ index: c.index, input: c.input, expected: c.expected, candidate: c, base: report.base?.examples[i] }))
    : []
  const failedCount = allExampleRows.filter((r) => r.candidate.score !== 1).length
  const pairedSummary = summarizePairedExamples(
    allExampleRows.map((r) => ({ candidateScore: r.candidate.score, baseScore: r.base?.score })),
  )
  const diffCount = pairedSummary.improved + pairedSummary.regressed
  const truncatedCount = allExampleRows.filter((r) => r.candidate.truncated || r.base?.truncated).length

  const exampleRows = allExampleRows.filter((row) => {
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

  const columns: Array<Column<ExampleDiffRow>> = [
    { id: 'index', header: '#', cell: (row) => <span className="tabular-nums text-enterprise-muted">{row.index}</span> },
    { id: 'input', header: t('eval.report.input'), cell: (row) => <span className="block max-w-[180px] truncate" title={row.input}>{row.input}</span> },
    { id: 'expected', header: t('eval.report.expected'), cell: (row) => <span className="block max-w-[120px] truncate text-enterprise-muted" title={row.expected}>{row.expected}</span> },
    { id: 'candidate', header: t('eval.report.candidateActual'), cell: (row) => scoreCell(row.candidate, t) },
  ]
  if (report?.base) {
    columns.push({ id: 'base', header: t('eval.report.baseActual'), cell: (row) => (row.base ? scoreCell(row.base, t) : <span className="text-enterprise-subtle">—</span>) })
  }
  columns.push({
    id: 'inspect',
    header: '',
    cellClassName: 'whitespace-nowrap text-right',
    cell: (row) => {
      const pos = exampleRows.findIndex((r) => r.index === row.index)
      return (
        <button
          type="button"
          onClick={() => { setSelectedPos(pos); setActiveExamplePos(pos) }}
          className="inline-flex h-7 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 text-xs font-medium text-enterprise-muted hover:border-enterprise-indigo hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
        >
          {t('consoleUx.eval.inspectRow')}
        </button>
      )
    },
  })

  const legCards: Array<{ leg: 'candidate' | 'base'; data: EvalLegReport }> = report
    ? [{ leg: 'candidate', data: report.candidate }, ...(report.base ? [{ leg: 'base' as const, data: report.base }] : [])]
    : []

  const settledLegColumns: Array<Column<EvalSettledLeg>> = [
    { id: 'leg', header: t('eval.detail.settledLegsLeg'), cell: (row) => <span className="font-mono text-xs">{t(`eval.report.${row.leg}Leg`)}</span> },
    { id: 'charged', header: t('common.labels.cost'), cell: (row) => <span className="font-mono tabular-nums">{formatPrice(row.chargedCny, { locale })}</span> },
  ]

  return (
    <BlueprintShell className="2xl:max-w-none">
      <div className="space-y-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-2.5">
          <Link to="/eval" aria-label={t('eval.detail.backToList')} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-control border border-enterprise-border bg-enterprise-surface px-3 text-sm font-medium tabular-nums text-enterprise-muted hover:border-enterprise-dim hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"><ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />{t('eval.detail.backToList')}</Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="min-w-0 truncate text-lg font-bold leading-tight tracking-tight text-enterprise-text">
                {run && candidateDisplay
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
              {run.state === 'completed' && winningVersionId ? (
                <Link
                  to={
                    winningModelId
                      ? `/deployments?modelId=${encodeURIComponent(winningModelId)}&versionId=${encodeURIComponent(winningVersionId)}${(run as unknown as { projectId?: string }).projectId ? `&projectId=${encodeURIComponent((run as unknown as { projectId: string }).projectId)}` : ''}`
                      : `/deployments?versionId=${encodeURIComponent(winningVersionId)}${(run as unknown as { projectId?: string }).projectId ? `&projectId=${encodeURIComponent((run as unknown as { projectId: string }).projectId)}` : ''}`
                  }
                  className="inline-flex h-8 items-center rounded-control bg-enterprise-indigo px-3.5 text-xs font-medium text-enterprise-on-accent hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                >
                  {t('consoleUx.handoff.deployWinner')}
                </Link>
              ) : null}
              {run.state === 'failed' ? (
                <Button type="button" size="sm" onClick={() => rerun.mutate(run)} loading={rerun.isPending}>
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
              <div className="bg-enterprise-surface px-4 py-3">
                <p className="text-xs font-medium tracking-tight text-enterprise-muted">{t('eval.verdict.label')}</p>
                {cmp ? (
                  <>
                    <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h2 className={`text-xl font-bold tracking-tight ${cmp.winner === 'candidate' ? 'text-enterprise-success' : cmp.winner === 'base' ? 'text-enterprise-danger' : 'text-enterprise-text'}`}>
                        {t(`eval.verdict.headline.${cmp.winner}`)}
                      </h2>
                      <Badge variant={cmp.winner === 'candidate' ? 'success' : cmp.winner === 'base' ? 'warning' : 'secondary'} className="px-1.5 py-0">
                        {t(`eval.report.winner.${cmp.winner}`)}
                      </Badge>
                    </div>
                    <p className="mt-1 flex flex-wrap items-baseline gap-x-2 font-mono text-xl font-bold tabular-nums text-enterprise-text">
                      <span className="whitespace-nowrap">{t('eval.report.avgScore')} {cmp.candidateAvgScore.toFixed(2)}</span>
                      <span className="whitespace-nowrap"><span className="text-enterprise-muted">vs</span> {cmp.baseAvgScore.toFixed(2)}</span>
                      <span className={`whitespace-nowrap text-base ${cmp.delta > 0 ? 'text-enterprise-success' : cmp.delta < 0 ? 'text-enterprise-danger' : 'text-enterprise-muted'}`}>
                        ({cmp.delta > 0 ? '+' : ''}{cmp.delta.toFixed(2)})
                      </span>
                    </p>
                    {cmp.stats ? <p className="mt-1.5 text-xs leading-5 text-enterprise-muted">{cmp.stats.measurement}</p> : null}
                    {pairedSummary.usable === 0 ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-enterprise-muted">
                        <span>{t('eval.outcome.none')}</span>
                        <Button type="button" size="sm" variant="outline" onClick={() => rerun.mutate(run)} loading={rerun.isPending}>
                          {t('eval.detail.rerun')}
                        </Button>
                      </div>
                    ) : cmp.winner === 'tie' ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-enterprise-muted">
                        <span>{t('eval.outcome.tie')}</span>
                        {pairedSummary.regressed > 0 ? (
                          <Button type="button" size="sm" variant="outline" onClick={() => setRowFilter('regressed')}>
                            {t('eval.outcome.reviewRegressed')}
                          </Button>
                        ) : null}
                        <Button type="button" size="sm" variant="outline" onClick={() => rerun.mutate(run)} loading={rerun.isPending}>
                          {t('eval.detail.rerun')}
                        </Button>
                      </div>
                    ) : cmp.winner === 'base' ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-enterprise-muted">
                        <span>{t('eval.outcome.base')}</span>
                        {pairedSummary.regressed > 0 ? (
                          <Button type="button" size="sm" variant="outline" onClick={() => setRowFilter('regressed')}>
                            {t('eval.outcome.reviewRegressed')}
                          </Button>
                        ) : null}
                        <Link to="/training?new=1" className="text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
                          {t('eval.outcome.improveTraining')}
                        </Link>
                      </div>
                    ) : pairedSummary.regressed > 0 ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-enterprise-muted">
                        <span>{t('eval.outcome.candidate')}</span>
                        <Button type="button" size="sm" variant="outline" onClick={() => setRowFilter('regressed')}>
                          {t('eval.outcome.reviewRegressed')}
                        </Button>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <>
                    <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h2 className="text-xl font-bold tracking-tight text-enterprise-text">
                        {t('eval.verdict.passRateTitle', { rate: `${(report.candidate.summary.passRate * 100).toFixed(1)}%` })}
                      </h2>
                      <Badge variant="secondary" className="px-1.5 py-0">{t('eval.verdict.modeSingle')}</Badge>
                    </div>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-enterprise-text">
                      {formatCount(report.candidate.summary.passedCount, locale)}
                      <span className="text-enterprise-muted">/</span>
                      {formatCount(report.candidate.summary.totalCount, locale)}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-enterprise-muted">
                      <span>{t('eval.outcome.single')}</span>
                      <Button type="button" size="sm" variant="outline" onClick={() => rerun.mutate(run)} loading={rerun.isPending}>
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
                    <Button type="button" onClick={() => rerun.mutate(run)} loading={rerun.isPending}>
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
                              onClick={() => { setRowFilter(s.id); setActiveExamplePos(null); setSelectedPos(0) }}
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

                  {selectedRow ? (
                  <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
                    <BlueprintGridCell className="bg-enterprise-surface p-4">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-enterprise-text">{t('eval.report.selectedTitle', { index: selectedRow.index })}</h3>
                          {selectedRow.base ? (
                            <Badge variant={classifyExample(selectedRow.candidate.score, selectedRow.base.score) === 'improved' ? 'success' : classifyExample(selectedRow.candidate.score, selectedRow.base.score) === 'regressed' ? 'danger' : 'secondary'} className="text-xs">
                              {t(`eval.report.verdict.${classifyExample(selectedRow.candidate.score, selectedRow.base.score)}`)}
                            </Badge>
                          ) : null}
                          <span className="ml-auto inline-flex items-center gap-1.5">
                            <Button type="button" size="sm" variant="outline" disabled={selectedIndex <= 0} onClick={() => setSelectedPos(selectedIndex - 1)} className="gap-1">
                              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                              {t('consoleUx.eval.prevExample')}
                            </Button>
                            <span className="font-mono text-xs tabular-nums text-enterprise-muted">{selectedIndex + 1} / {formatCount(exampleRows.length, locale)}</span>
                            <Button type="button" size="sm" variant="outline" disabled={selectedIndex >= exampleRows.length - 1} onClick={() => setSelectedPos(selectedIndex + 1)} className="gap-1">
                              {t('consoleUx.eval.nextExample')}
                              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                            <Button type="button" size="sm" variant="secondary" onClick={() => setActiveExamplePos(selectedIndex)}>
                              {t('consoleUx.eval.inspectRow')}
                            </Button>
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          <p className="font-mono text-eyebrow uppercase text-enterprise-subtle">{t('eval.report.input')}</p>
                          <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words border border-enterprise-border bg-enterprise-bg p-3 font-mono text-xs leading-5 text-enterprise-text">{selectedRow.input}</pre>
                        </div>
                        <div className={`grid gap-3 ${selectedRow.base ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
                          <div className="space-y-1.5">
                            <p className="font-mono text-eyebrow uppercase text-enterprise-subtle">{t('eval.report.expected')}</p>
                            <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words border border-enterprise-border bg-enterprise-bg p-3 font-mono text-xs leading-5 text-enterprise-muted">{selectedRow.expected}</pre>
                          </div>
                          <div className="space-y-1.5">
                            <p className="flex items-center gap-2 text-xs font-semibold text-enterprise-text">
                              {t('eval.report.candidateLeg')}
                              <Badge variant={selectedRow.candidate.score === 1 ? 'success' : 'danger'} className="font-mono text-xs">{selectedRow.candidate.score === 1 ? '✓ 1' : '✗ 0'}</Badge>
                            </p>
                            <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words border border-enterprise-border bg-enterprise-bg p-3 font-mono text-xs leading-5 text-enterprise-text">{selectedRow.candidate.actual || t('eval.report.emptyActual')}</pre>
                          </div>
                          {selectedRow.base ? (
                            <div className="space-y-1.5">
                              <p className="flex items-center gap-2 text-xs font-semibold text-enterprise-text">
                                {t('eval.report.baseLeg')}
                                <Badge variant={selectedRow.base.score === 1 ? 'success' : 'danger'} className="font-mono text-xs">{selectedRow.base.score === 1 ? '✓ 1' : '✗ 0'}</Badge>
                              </p>
                              <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words border border-enterprise-border bg-enterprise-bg p-3 font-mono text-xs leading-5 text-enterprise-text">{selectedRow.base.actual || t('eval.report.emptyActual')}</pre>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </BlueprintGridCell>
                  </BlueprintGrid>
                  ) : null}
                <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
                  <BlueprintGridCell className="bg-enterprise-surface p-4">
                    <div className="space-y-3">
                      <h2 className="text-sm font-semibold text-enterprise-text">{t(legCards.length > 1 ? 'eval.report.comparisonTitle' : 'eval.report.runSummaryTitle')}</h2>
                      <div className={`grid gap-3 ${legCards.length > 1 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
                        {legCards.map(({ leg, data }) => {
                          const summary = data.summary
                          return (
                            <div key={leg} className="rounded-none border border-enterprise-border bg-enterprise-bg p-4">
                              <p className="text-xs font-medium tracking-tight text-enterprise-muted">{t(`eval.report.${leg}Leg`)}</p>
                              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-enterprise-text">{summary.avgScore.toFixed(2)}</p>
                              <p className="text-xs text-enterprise-subtle">{t('eval.report.avgScore')}</p>
                              <div className="mt-2 space-y-0.5 font-mono text-xs text-enterprise-muted">
                                <span className="block">{t('eval.report.passRate')}: {(summary.passRate * 100).toFixed(1)}% ({formatCount(summary.passedCount, locale)}/{formatCount(summary.totalCount, locale)})</span>
                                {summary.chargedCny !== null ? (
                                  <span className="block">{t('common.labels.cost')}: {formatPrice(summary.chargedCny, { locale })}</span>
                                ) : null}
                              </div>
                            </div>
                          )
                        })}
                        {cmp ? (
                          <div className="rounded-none border border-enterprise-border bg-enterprise-bg p-4">
                            <p className="text-xs font-medium tracking-tight text-enterprise-muted">{t('eval.report.deltaLabel')}</p>
                            <p className={`mt-1 font-mono text-2xl font-bold tabular-nums ${cmp.delta > 0 ? 'text-enterprise-success' : cmp.delta < 0 ? 'text-enterprise-danger' : 'text-enterprise-text'}`}>
                              {cmp.delta > 0 ? '+' : ''}{cmp.delta.toFixed(2)}
                            </p>
                            <p className="text-xs text-enterprise-subtle">{t('eval.report.deltaDesc')}</p>
                            <div className="mt-2 space-y-0.5 font-mono text-xs text-enterprise-muted">
                              <span className="block">{t('eval.report.winnerLabel')}: <Badge variant={cmp.winner === 'candidate' ? 'success' : cmp.winner === 'base' ? 'warning' : 'secondary'} className="whitespace-nowrap px-1.5 py-0">{t(`eval.report.winner.${cmp.winner}`)}</Badge></span>
                            </div>
                          </div>
                        ) : spread ? (
                          <div className="rounded-none border border-enterprise-border bg-enterprise-bg p-4">
                            <p className="text-xs font-medium tracking-tight text-enterprise-muted">{t('eval.report.spreadLabel')}</p>
                            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-enterprise-text">{pct(spread.interval[0])} – {pct(spread.interval[1])}</p>
                            <p className="text-xs text-enterprise-subtle">{t('eval.report.intervalLabel')}</p>
                            {spread.n !== spread.requestedExamples ? (
                              <div className="mt-2 space-y-0.5 font-mono text-xs text-enterprise-muted">
                                <span className="block">{t('eval.report.scoredOf', { n: formatCount(spread.n, locale), requested: formatCount(spread.requestedExamples, locale) })}</span>
                              </div>
                            ) : null}
                            <p className="mt-2 text-xs leading-5 text-enterprise-muted">{spread.measurement}</p>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </BlueprintGridCell>
                </BlueprintGrid>

                <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
                  <BlueprintGridCell className="bg-enterprise-surface p-4">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-sm font-semibold text-enterprise-text">{t(examplesTitleKey)}</h2>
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
                            onClick={() => {
                              setRowFilter(f.id)
                              setActiveExamplePos(null)
                              setSelectedPos(0)
                            }}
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
                      <Table<ExampleDiffRow> caption={t(examplesTitleKey)} ariaLabel={t(examplesTitleKey)} columns={columns} data={exampleRows} density="compact" getRowId={(row) => String(row.index)} emptyText={t('common.noData')} />
                    </div>
                  </BlueprintGridCell>
                </BlueprintGrid>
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
