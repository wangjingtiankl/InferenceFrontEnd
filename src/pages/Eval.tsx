import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { useTranslation } from 'react-i18next'
import { useOrgGuard } from '@/components/OrgGuard'
import { useLocale } from '@/stores/locale'
import { formatApiError } from '@/lib/api'
import { explainEvalRunError } from '@/lib/error-taxonomy'
import { useOrgQuery } from '@/lib/queries'
import { evalsKeys, fetchEvalRun, fetchEvalRuns } from '@/lib/resources/evals'
import { shortId, formatDateLocale } from '@/lib/unwrap'
import { formatCount, formatPrice } from '@/lib/format'
import { EVAL_POLL_MS } from '@/lib/constants'
import { isEvalActive } from '@/lib/states'
import { isPartiallyChargedEvalRun } from '@/lib/evalCharge'
import { useVersionModelDisplay } from '@/lib/modelDisplay'
import { datasetsKeys, fetchDatasets } from '@/lib/resources/datasets'
import { Button } from '@/components/ui/button'
import { ChevronDown } from 'lucide-react'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { DataToolbar } from '@/components/ui/data-toolbar'
import { EmptyState, ListEmpty, ListError, ListSkeleton } from '@/components/ui/list-row'
import { CopyableId } from '@/components/CopyableId'
import { PageHeader } from '@/components/PageHeader'
import { BlueprintGrid } from '@/components/blueprint/BlueprintGrid'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import { useEvalCreate } from './eval/useEvalCreate'
import { EvalCreatePanel } from './eval/EvalCreatePanel'
import type { EvalRun } from '@/types/api'

const NO_RUNS: EvalRun[] = []

export function Eval() {
  const [params] = useSearchParams()
  const { t } = useTranslation()
  const orgId = useOrg(s => s.activeOrgId)
  const retry = params.get('retry')
  const original = useOrgQuery(evalsKeys.run(retry ?? ''), id => fetchEvalRun(id, retry!), { enabled: !!retry })
  if (retry && orgId) {
    if (original.isError) return <ListError message={t('eval.toast.rerunFailed')} onRetry={() => void original.refetch()} />
    if (!original.data) return <ListSkeleton count={3} />
  }
  return <EvalWorkspace key={`${orgId}:${retry}`} previous={retry ? original.data?.run : undefined} />
}

function EvalWorkspace({ previous }: { previous?: EvalRun }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const orgGuard = useOrgGuard({ titleKey: 'common.noOrgTitle' })
  const ec = useEvalCreate(previous)
  const [search, setSearch] = useState('')
  const [stateFilter, setStateFilter] = useState<'all' | 'active' | 'completed' | 'failed'>('all')

  const runsQ = useOrgQuery(
    evalsKeys.runs,
    (orgId) => fetchEvalRuns(orgId),
    {
      pollWhile: (data) => (data?.runs ?? []).some((r) => isEvalActive(r.state)),
      pollMs: EVAL_POLL_MS,
    },
  )

  const runs = runsQ.data?.runs ?? NO_RUNS
  const versionDisplayMap = useVersionModelDisplay(runs.flatMap((r) => [r.candidateVersionId, r.baseVersionId]))
  const datasetsQ = useOrgQuery(datasetsKeys.list, (orgId) => fetchDatasets(orgId), { enabled: runs.length > 0 })
  const datasetNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const d of datasetsQ.data?.datasets ?? []) map.set(String(d.id), String(d.name ?? d.id))
    return map
  }, [datasetsQ.data])
  const filteredRuns = useMemo(() => {
    const q = search.trim().toLowerCase()
    return runs.filter((r) => {
      if (stateFilter === 'active' && !isEvalActive(r.state)) return false
      if (stateFilter === 'completed' && r.state !== 'completed') return false
      if (stateFilter === 'failed' && r.state !== 'failed') return false
      if (!q) return true
      return (
        r.id.toLowerCase().includes(q) ||
        r.candidateVersionId.toLowerCase().includes(q) ||
        (r.baseVersionId ?? '').toLowerCase().includes(q) ||
        r.datasetId.toLowerCase().includes(q) ||
        r.scorer.type.toLowerCase().includes(q)
      )
    })
  }, [runs, search, stateFilter])

  if (orgGuard.state !== 'ready') {
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader titleKey="eval.title" />
        </div>
        {orgGuard.node}
      </BlueprintShell>
    )
  }

  const hasActive = runs.some((r) => isEvalActive(r.state))
  const isPolling = hasActive && !runsQ.isError

  return (
    <BlueprintShell>
      <div className="space-y-0">
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="eval.title"
            actions={
              <>
                <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">
                  {t('eval.count', { count: runs.length })}
                </Badge>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 py-1 text-xs tabular-nums text-enterprise-muted">
                  <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 rounded-full motion-reduce:animate-none ${isPolling ? 'bg-enterprise-indigo landing-status-pulse' : 'bg-enterprise-border'}`} />
                  <span className="min-w-[3ch] text-center">{isPolling ? t('common.live') : t('common.idle')}</span>
                </span>
                <span className="sr-only" aria-live="polite" aria-atomic="true">
                  {isPolling ? t('eval.polling') : t('eval.pollingPaused')}
                </span>
                <Button
                  type="button"
                  variant={ec.formOpen ? 'secondary' : 'default'}
                  size="sm"
                  onClick={() => (ec.formOpen ? ec.setFormOpen(false) : ec.openForm())}
                  aria-expanded={ec.formOpen}
                  aria-controls="eval-form-panel"
                  className="shrink-0 gap-1.5"
                >
                  {ec.formOpen ? t('eval.detail.backToList') : t('eval.submit.title')}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${ec.formOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </Button>
              </>
            }
          />
        </div>

        {previous && ec.formOpen && <div className="border-l-4 border-enterprise-warning bg-enterprise-surface p-4 text-sm" role="status">
          <Link to={`/eval/${encodeURIComponent(previous.id)}`} className="font-semibold text-enterprise-indigo">{t('eval.detail.rerun')} · {previous.id}</Link>
          <p>{t('studio.retry', { amount: previous.chargedCny == null ? '—' : formatPrice(previous.chargedCny, { locale }) })}</p>
        </div>}
        <EvalCreatePanel ec={ec} />

        {!ec.formOpen && <>
        {runs.length > 0 ? (
          <DataToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder={t('consoleUx.eval.searchPlaceholder')}
            activeFilter={stateFilter}
            onFilterChange={setStateFilter}
            filters={[
              { value: 'all', label: t('datasets.filter.all'), count: runs.length },
              { value: 'active', label: t('consoleUx.eval.filterActive'), count: runs.filter((r) => isEvalActive(r.state)).length },
              { value: 'completed', label: t('consoleUx.eval.filterCompleted'), count: runs.filter((r) => r.state === 'completed').length },
              { value: 'failed', label: t('consoleUx.eval.filterFailed'), count: runs.filter((r) => r.state === 'failed').length },
            ]}
            countLabel={`${formatCount(filteredRuns.length, locale)} / ${formatCount(runs.length, locale)}`}
          />
        ) : null}

        {runsQ.isLoading ? (
          <ListSkeleton count={3} />
        ) : runsQ.isError ? (
          <ListError message={formatApiError(runsQ.error, t('eval.list.failedTitle'))} onRetry={() => runsQ.refetch()} />
        ) : runs.length === 0 ? (
          <ListEmpty
            title={t('eval.list.emptyTitle')}
            description={t('eval.list.emptyDesc')}
            action={
              <Button type="button" onClick={ec.openForm} className="rounded-full">
                {t('eval.submit.title')}
              </Button>
            }
          />
        ) : filteredRuns.length === 0 ? (
          <EmptyState
            variant="filtered"
            illustration="search"
            title={t('consoleUx.common.noMatchesTitle')}
            description={t('consoleUx.common.noMatchesDesc')}
            className="m-4"
            onClearFilters={() => {
              setSearch('')
              setStateFilter('all')
            }}
          />
        ) : (
          <BlueprintGrid cols={1} className="gap-px bg-enterprise-border motion-list">
            {filteredRuns.map((r, idx) => {
              const num = String(idx + 1).padStart(2, '0')
              const h = humanStateLabel(r.state, { t, domain: 'eval' })
              const showsOutcome = !!(r.candidateSummary || r.error || r.errorCode)
              const candidateDisplay = versionDisplayMap.get(r.candidateVersionId) ?? shortId(r.candidateVersionId)
              const baseDisplay = r.baseVersionId ? (versionDisplayMap.get(r.baseVersionId) ?? shortId(r.baseVersionId)) : null
              const datasetName = datasetNameById.get(r.datasetId) ?? shortId(r.datasetId)
              const scorerLabel = t(`eval.scorers.${r.scorer.type}`, { defaultValue: r.scorer.type })
              const nextStepText = r.state === 'failed' ? t('eval.list.nextFailed') : r.state === 'completed' ? t('eval.list.nextReview') : isEvalActive(r.state) ? t('eval.list.nextRunning') : null
              return (
                <NumberedRow key={r.id} num={num} title={baseDisplay ? t('eval.list.runTitle', { candidate: candidateDisplay, base: baseDisplay }) : t('eval.list.runTitleSingle', { candidate: candidateDisplay })} description={`${scorerLabel} · ${datasetName} · ${t('eval.examplesCount', { count: formatCount(r.examplesCount, locale) })}`} href={`/eval/${r.id}`}>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={stateBadge(r.state)} className="font-mono text-xs tabular-nums" title={r.state}>{h.label}</Badge>
                    {isPartiallyChargedEvalRun(r) ? (
                      <Badge variant="warning" className="whitespace-nowrap px-1.5 py-0 text-xs">{t('eval.list.partiallyCharged')}</Badge>
                    ) : null}
                    {r.candidateSummary && r.baseSummary ? (
                      <>
                        <span className="font-mono text-xs tabular-nums text-enterprise-muted">{t('eval.list.avgScores', { candidate: r.candidateSummary.avgScore.toFixed(2), base: r.baseSummary.avgScore.toFixed(2) })}</span>
                        {(() => {
                          const w = r.candidateSummary!.avgScore > r.baseSummary!.avgScore ? 'candidate' : r.candidateSummary!.avgScore < r.baseSummary!.avgScore ? 'base' : 'tie'
                          return <Badge variant={w === 'candidate' ? 'success' : w === 'base' ? 'warning' : 'secondary'} className="px-1.5 py-0 font-mono text-xs tabular-nums">{t(`eval.report.winner.${w}`)}</Badge>
                        })()}
                      </>
                    ) : r.mode === 'single' && r.candidateSummary ? (
                      <span className="font-mono text-xs tabular-nums text-enterprise-muted">{t('eval.report.passRate')}: {(r.candidateSummary.passRate * 100).toFixed(1)}%</span>
                    ) : r.error || r.errorCode ? (
                      <span className="break-all text-enterprise-danger">{explainEvalRunError(r.errorCode, t, t('eval.runErrors.UNKNOWN_FAILURE'))}</span>
                    ) : null}
                    {r.chargedCny !== null ? (
                      <>
                        {showsOutcome ? <span aria-hidden="true" className="text-enterprise-muted">·</span> : null}
                        <span className="font-mono text-xs tabular-nums text-enterprise-muted">{formatPrice(r.chargedCny, { locale })}</span>
                      </>
                    ) : null}
                    <span className="ml-1 inline-flex items-center gap-1">
                      <Link to={`/eval/${r.id}`} onClick={(e) => e.stopPropagation()} className="inline-flex h-7 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('eval.list.detail')}</Link>
                    </span>
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1 text-xs text-enterprise-muted">
                    <span>{t('eval.list.candidate')}</span> <span className="text-enterprise-text">{candidateDisplay}</span>
                    {baseDisplay ? <><span aria-hidden="true">·</span> <span>{t('eval.list.base')}</span> <span className="text-enterprise-text">{baseDisplay}</span></> : null}
                    <span aria-hidden="true">·</span> <span>{t('eval.list.dataset')}</span> <span className="text-enterprise-text">{datasetName}</span> <span aria-hidden="true">·</span> <span className="font-mono">{formatDateLocale(r.createdAt, locale)}</span>
                    {nextStepText ? <><span aria-hidden="true">·</span> <span>{nextStepText}</span></> : null}
                  </span>
                  <details className="mt-1 text-xs text-enterprise-subtle">
                    <summary className="cursor-pointer hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('eval.list.idsDetails')}</summary>
                    <span className="mt-1 flex flex-wrap items-center gap-1">
                      <CopyableId id={r.id} /><span>{t('eval.list.candidate')}</span><CopyableId id={r.candidateVersionId} /><span>{t('eval.list.base')}</span><CopyableId id={r.baseVersionId} /><span>{t('eval.list.dataset')}</span><CopyableId id={r.datasetId} />
                    </span>
                  </details>
                </NumberedRow>
              )
            })}
          </BlueprintGrid>
        )}
        </>}
      </div>
    </BlueprintShell>
  )
}
