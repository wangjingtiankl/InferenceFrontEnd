import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useLocale } from '@/stores/locale'
import { formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { evalsKeys, fetchEvalRun, createEvalRun, exportEvalRun } from '@/lib/resources/evals'
import { formatDateTimeLocale, shortId } from '@/lib/unwrap'
import { formatCount, formatPrice } from '@/lib/format'
import { EVAL_POLL_MS } from '@/lib/constants'
import { isEvalActive } from '@/lib/states'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ChevronLeft } from '@/components/ui/icon'
import { EmptyState } from '@/components/ui/empty-state'
import { ListError, ListSkeleton } from '@/components/ui/list-row'
import { CopyableId } from '@/components/CopyableId'
import { DetailList, type DetailItem } from '@/components/DetailList'
import { JsonViewer } from '@/components/JsonViewer'
import { useToast } from '@/components/ui/toast'
import { Table, type Column } from '@/components/ui/table'
import { BlueprintShell, BlueprintGrid, BlueprintGridCell } from '@/components/blueprint'
import type { EvalExampleScore, EvalReport, EvalRun } from '@/types/api'

type ExampleRow = { index: number; input: string; expected: string; candidate: EvalExampleScore; base: EvalExampleScore | undefined }

function scoreCell(score: EvalExampleScore, t: (k: string, o?: Record<string, unknown>) => string): React.ReactNode {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <Badge variant={score.score === 1 ? 'success' : 'danger'} className="shrink-0 whitespace-nowrap px-1.5 py-0 text-[11px]" title={score.detail}>
        {score.score === 1 ? '✓1' : '✗0'}
      </Badge>
      <span className="min-w-0 max-w-[220px] truncate text-enterprise-muted" title={score.actual}>
        {score.actual || t('eval.report.emptyActual')}
      </span>
    </span>
  )
}

export function EvalDetail() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId, orgs, error: orgsError, refresh: refreshOrgs } = useOrg()
  const { runId } = useParams<{ runId: string }>()
  const qc = useQueryClient()
  const { toast } = useToast()
  const navigate = useNavigate()

  const runQ = useOrgQuery(
    evalsKeys.run(runId ?? ''),
    (orgId) => fetchEvalRun(orgId, runId ?? ''),
    {
      enabled: !!runId,
      pollWhile: (data) => {
        const s = data?.run.state
        return s ? isEvalActive(s) : false
      },
      pollMs: EVAL_POLL_MS,
    },
  )

  const rerun = useOrgMutation(
    (orgId, run: EvalRun) =>
      createEvalRun(orgId, {
        candidateVersionId: run.candidateVersionId,
        baseVersionId: run.baseVersionId,
        datasetId: run.datasetId,
        scorer: run.scorer,
      }),
    {
      onSuccess: (run) => {
        void qc.invalidateQueries({ queryKey: evalsKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('eval.toast.submittedTitle'), description: t('eval.toast.submittedDesc', { examples: run.examplesCount }) })
        navigate(`/eval/${run.id}`)
      },
      onError: (e) => {
        const msg = formatApiError(e, t('eval.toast.rerunFailed'))
        toast({ variant: 'error', title: t('eval.toast.rerunFailed'), description: msg })
      },
    },
  )

  // Report export (issue 14 item 4): the backend ships a text/markdown
  // attachment; download it as a .md file named after the run.
  const [exporting, setExporting] = useState(false)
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
    } catch (e) {
      toast({ variant: 'error', title: t('eval.toast.exportFailed'), description: formatApiError(e, t('eval.toast.exportFailed')) })
    } finally {
      setExporting(false)
    }
  }

  // Org list fetch failed with nothing usable cached — retry before any
  // org-scoped content; a stale-but-usable orgs list is not blocked.
  if (!activeOrgId || (orgsError && orgs.length === 0)) {
    return (
      <BlueprintShell>
        {orgsError ? (
          <ListError message={orgsError} onRetry={refreshOrgs} className="m-4" />
        ) : (
        <EmptyState
          title={t('common.noOrgTitle')}
          action={
            <Button
              type="button"
              variant="outline"
              className="min-h-9 rounded-full px-4 text-xs font-medium"
              onClick={() => window.dispatchEvent(new CustomEvent('togence:open-org-picker'))}
            >
              {t('common.selectOrg')}
            </Button>
          }
        />
        )}
      </BlueprintShell>
    )
  }
  // Route guarantees :runId — kept as a not-found guard rather than an org state.
  if (!runId) {
    return (
      <BlueprintShell>
        <EmptyState
          title={t('eval.detail.notFoundTitle')}
          action={
            <Link to="/eval" className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">
              {t('eval.detail.backToList')}
            </Link>
          }
        />
      </BlueprintShell>
    )
  }

  const run = runQ.data?.run
  const report = runQ.data?.report ?? null
  const isPolling = !!run && isEvalActive(run.state) && !runQ.isError

  // Meta field table — same DetailList vocabulary as other detail pages: IDs via
  // CopyableId, scorer config as label/value rows, no inline '·' separators.
  const metaItems: DetailItem[] = []
  if (run) {
    metaItems.push(
      { key: 'candidate', label: t('eval.list.candidate'), value: <CopyableId id={run.candidateVersionId} len={12} /> },
      { key: 'base', label: t('eval.list.base'), value: <CopyableId id={run.baseVersionId} len={12} /> },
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
      { key: 'gpu', label: t('eval.detail.gpuLabel'), value: run.gpuType },
      { key: 'created', label: t('eval.detail.createdLabel'), value: formatDateTimeLocale(run.createdAt, locale) },
    )
  }

  const columns: Array<Column<ExampleRow>> = [
    { id: 'index', header: '#', cell: (row) => <span className="tabular-nums text-enterprise-muted">{row.index}</span> },
    { id: 'input', header: t('eval.report.input'), cell: (row) => <span className="block max-w-[260px] truncate" title={row.input}>{row.input}</span> },
    { id: 'expected', header: t('eval.report.expected'), cell: (row) => <span className="block max-w-[160px] truncate text-enterprise-muted" title={row.expected}>{row.expected}</span> },
    { id: 'candidate', header: t('eval.report.candidateActual'), cell: (row) => scoreCell(row.candidate, t) },
    { id: 'base', header: t('eval.report.baseActual'), cell: (row) => (row.base ? scoreCell(row.base, t) : <span className="text-enterprise-subtle">—</span>) },
  ]

  const exampleRows: ExampleRow[] = report
    ? report.candidate.examples.map((c, i) => ({ index: c.index, input: c.input, expected: c.expected, candidate: c, base: report.base.examples[i] }))
    : []

  // Layout widens to 1650 at 2xl while BlueprintShell caps at 1280 — stretch the
  // shell at 2xl so the content column doesn't leave a dead band on the right.
  return (
    <BlueprintShell className="2xl:max-w-none">
      <div className="space-y-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <Link to="/eval" aria-label={t('eval.detail.backToList')} className="inline-flex min-h-11 h-11 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-sm font-medium tabular-nums text-enterprise-muted hover:bg-enterprise-raised hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none shrink-0"><ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />{t('eval.detail.backToList')}</Link>
          <div className="min-w-0">
            <p className="text-[11px] font-normal uppercase tracking-[0.16em] text-enterprise-subtle">{t('eval.detail.eyebrow')}</p>
            <div className="flex items-center gap-1">
              <h1 className="min-w-0 break-all font-mono text-[clamp(1.25rem,2.5vw,1.75rem)] font-bold leading-tight tracking-[-0.02em] text-enterprise-text">{shortId(run?.id ?? runId)}</h1>
              <CopyableId id={run?.id ?? runId} len={12} />
            </div>
          </div>
          {run ? (
            <Badge variant={stateBadge(run.state)} className="font-mono text-xs tabular-nums whitespace-nowrap" title={run.state}>
              {humanStateLabel(run.state, { t, domain: 'eval' }).label}
            </Badge>
          ) : null}
          <span className="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 py-1 text-xs tabular-nums text-enterprise-muted">
            <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 rounded-full motion-reduce:animate-none ${isPolling ? 'bg-enterprise-indigo motion-safe:animate-pulse' : 'bg-enterprise-border'}`} />
            <span className="text-center">{isPolling ? t('eval.polling', { s: EVAL_POLL_MS / 1000 }) : t('eval.pollingPaused')}</span>
          </span>
          <span className="sr-only" aria-live="polite" aria-atomic="true">{isPolling ? t('eval.polling', { s: EVAL_POLL_MS / 1000 }) : t('eval.pollingPaused')}</span>
          {run ? (
            <span className="inline-flex flex-wrap items-center gap-2">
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
          <div className="p-4">
            <ListSkeleton count={3} />
          </div>
        ) : runQ.isError ? (
          <div className="p-4">
            <ListError message={formatApiError(runQ.error, t('eval.detail.failedTitle'))} onRetry={() => runQ.refetch()} />
          </div>
        ) : run ? (
          <>
            {/* verdict headline (issue 14 item 4): "candidate vs base, N examples,
                avg X → Y, winner" is the headline; GPU-seconds stay a footnote in
                the per-leg cards below. Same phrasing as the markdown export. */}
            {run.state === 'completed' && report ? (
              <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-5">
                <p className="text-xs font-medium tracking-tight text-enterprise-muted">{t('eval.verdict.label')}</p>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2 className={`text-xl font-bold tracking-tight ${report.comparison.winner === 'candidate' ? 'text-enterprise-success' : report.comparison.winner === 'base' ? 'text-enterprise-danger' : 'text-enterprise-text'}`}>
                    {t(`eval.verdict.headline.${report.comparison.winner}`)}
                  </h2>
                  <Badge variant={report.comparison.winner === 'candidate' ? 'success' : report.comparison.winner === 'base' ? 'warning' : 'secondary'} className="px-1.5 py-0">
                    {t(`eval.report.winner.${report.comparison.winner}`)}
                  </Badge>
                </div>
                {/* atomic chunks: wrap can only land between spans, so the
                    "vs X (+Δ)" comparison never splits mid-phrase */}
                <p className="mt-1 flex flex-wrap items-baseline gap-x-2 font-mono text-2xl font-bold tabular-nums text-enterprise-text">
                  <span className="whitespace-nowrap">{t('eval.report.avgScore')} {report.comparison.candidateAvgScore.toFixed(2)}</span>
                  <span className="whitespace-nowrap"><span className="text-enterprise-muted">vs</span> {report.comparison.baseAvgScore.toFixed(2)}</span>
                  <span className={`whitespace-nowrap text-base ${report.comparison.delta > 0 ? 'text-enterprise-success' : report.comparison.delta < 0 ? 'text-enterprise-danger' : 'text-enterprise-muted'}`}>
                    ({report.comparison.delta > 0 ? '+' : ''}{report.comparison.delta.toFixed(2)})
                  </span>
                </p>
                {run.scorer.type === 'judge' ? (
                  <p className="mt-1.5 text-xs text-enterprise-muted">{t('eval.verdict.judgeNote')}</p>
                ) : null}
              </div>
            ) : null}

            {/* meta field table — DetailList stacks label/value on mobile so key-value
                pairs never split across a wrap and no separator can dangle */}
            <div className="border-b border-enterprise-border bg-enterprise-bg px-4 py-1">
              <DetailList items={metaItems} />
            </div>

            {/* non-terminal: evaluating placeholders (§6.3) */}
            {run.state === 'queued' || run.state === 'running' ? (
              <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
                <BlueprintGridCell className="bg-enterprise-surface p-6">
                  <div className="flex flex-col items-center gap-3 py-6 text-center" role="status" aria-live="polite" aria-busy="true">
                    <div className="h-8 w-8 motion-safe:animate-spin motion-reduce:animate-none rounded-full border-2 border-enterprise-border border-t-enterprise-indigo" aria-hidden="true" />
                    <p className="text-sm font-medium text-enterprise-text">{t('eval.detail.evaluatingTitle')}</p>
                    <p className="max-w-[60ch] text-xs leading-5 text-enterprise-muted">{t('eval.detail.evaluatingDesc', { ms: EVAL_POLL_MS })}</p>
                    <div className="mt-2 grid w-full max-w-[560px] gap-3 md:grid-cols-2">
                      {(['candidate', 'base'] as const).map((leg) => (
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

            {/* failed: error + re-run CTA (§6.3) */}
            {run.state === 'failed' ? (
              <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
                <BlueprintGridCell className="bg-enterprise-surface p-6">
                  <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-4">
                    <p className="text-sm font-medium text-enterprise-danger">{t('eval.detail.failedTitle')}</p>
                    <p className="mt-1 break-all font-mono text-xs leading-5 text-enterprise-danger">{run.error ?? t('common.failed')}</p>
                    <p className="mt-2 text-xs leading-4 text-enterprise-muted">{t('eval.detail.failedDesc')}</p>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button type="button" onClick={() => rerun.mutate(run)} loading={rerun.isPending} className="rounded-full">
                      {t('eval.detail.rerun')} <span aria-hidden="true" className="ml-1">→</span>
                    </Button>
                    <Link to="/eval" className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">
                      {t('eval.detail.backToList')}
                    </Link>
                  </div>
                </BlueprintGridCell>
              </BlueprintGrid>
            ) : null}

            {/* completed: comparison summary + per-example table */}
            {run.state === 'completed' && report ? (
              <>
                <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
                  <BlueprintGridCell className="bg-enterprise-surface p-4">
                    <div className="space-y-3">
                      <h2 className="text-sm font-semibold text-enterprise-text">{t('eval.report.comparisonTitle')}</h2>
                      <div className="grid gap-3 md:grid-cols-3">
                        {(['candidate', 'base'] as const).map((leg) => {
                          const summary = report[leg].summary
                          return (
                            <div key={leg} className="rounded-none border border-enterprise-border bg-enterprise-bg p-4">
                              <p className="text-xs font-medium tracking-tight text-enterprise-muted">{t(`eval.report.${leg}Leg`)}</p>
                              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-enterprise-text">{summary.avgScore.toFixed(2)}</p>
                              <p className="text-xs text-enterprise-subtle">{t('eval.report.avgScore')}</p>
                              <div className="mt-2 space-y-0.5 font-mono text-xs text-enterprise-muted">
                                <span className="block">{t('eval.report.passRate')}: {(summary.passRate * 100).toFixed(1)}% ({formatCount(summary.passedCount, locale)}/{formatCount(summary.totalCount, locale)})</span>
                                <span className="block">{t('eval.report.gpuSeconds')}: {formatCount(summary.gpuSeconds, locale)} · {summary.gpuType}</span>
                                <span className="block">{t('common.labels.cost')}: {formatPrice(summary.costCny, { locale })}</span>
                              </div>
                            </div>
                          )
                        })}
                        <div className="rounded-none border border-enterprise-border bg-enterprise-bg p-4">
                          <p className="text-xs font-medium tracking-tight text-enterprise-muted">{t('eval.report.deltaLabel')}</p>
                          <p className={`mt-1 font-mono text-2xl font-bold tabular-nums ${report.comparison.delta > 0 ? 'text-enterprise-success' : report.comparison.delta < 0 ? 'text-enterprise-danger' : 'text-enterprise-text'}`}>
                            {report.comparison.delta > 0 ? '+' : ''}{report.comparison.delta.toFixed(2)}
                          </p>
                          <p className="text-xs text-enterprise-subtle">{t('eval.report.deltaDesc')}</p>
                          <div className="mt-2 space-y-0.5 font-mono text-xs text-enterprise-muted">
                            <span className="block">{t('eval.report.winnerLabel')}: <Badge variant={report.comparison.winner === 'candidate' ? 'success' : report.comparison.winner === 'base' ? 'warning' : 'secondary'} className="whitespace-nowrap px-1.5 py-0">{t(`eval.report.winner.${report.comparison.winner}`)}</Badge></span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </BlueprintGridCell>
                </BlueprintGrid>

                <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
                  <BlueprintGridCell className="bg-enterprise-surface p-4">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-sm font-semibold text-enterprise-text">{t('eval.report.examplesTitle')}</h2>
                        <span className="text-xs text-enterprise-subtle">{t('eval.report.examplesHint')}</span>
                      </div>
                      <Table<ExampleRow>
                        caption={t('eval.report.examplesTitle')}
                        ariaLabel={t('eval.report.examplesTitle')}
                        columns={columns}
                        data={exampleRows}
                        density="compact"
                        getRowId={(row) => String(row.index)}
                        emptyText={t('common.noData')}
                      />
                    </div>
                  </BlueprintGridCell>
                </BlueprintGrid>
              </>
            ) : null}

            <div className="px-0 py-2">
              <JsonViewer data={runQ.data} title={t('common.rawPayload')} defaultCollapsed variant="reference" />
            </div>
          </>
        ) : (
          <EmptyState
            illustration="search"
            title={t('eval.detail.notFoundTitle')}
            description={t('eval.detail.notFoundDesc')}
            action={
              <Link to="/eval" className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">
                {t('eval.detail.backToList')}
              </Link>
            }
          />
        )}
      </div>
    </BlueprintShell>
  )
}
