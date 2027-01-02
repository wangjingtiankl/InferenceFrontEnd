import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useLocale } from '@/stores/locale'
import { formatCount, formatPrice } from '@/lib/format'
import { shortId } from '@/lib/unwrap'
import { formatApiError } from '@/lib/api'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ListEmpty, ListError, ListSkeleton } from '@/components/ui/list-row'
import { CopyableId } from '@/components/CopyableId'
import { ConfirmDialog, CONFIRM_TOKEN } from '@/components/ui/confirm-dialog'
import { BlueprintGrid } from '@/components/blueprint/BlueprintGrid'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import { isTrainingActive, isTrainingTerminal, TRAINING_ACTIVE_STATES, TRAINING_CANCELLABLE_STATES, TRAINING_TERMINAL_STATES, type TrainingState } from '@/lib/states'
import { Input, Select } from '@/components/ui/input'
import { useTranslation } from 'react-i18next'
import { useVersionModelDisplay } from '@/lib/modelDisplay'
import { useOrgQuery } from '@/lib/queries'
import { datasetsKeys, fetchDatasets } from '@/lib/resources/datasets'
import { classifyTrainingFailure } from '../trainingRecovery'
import type { useJobsList } from './useJobsList'
import { compareOutputUrl, deployVersionUrl } from './outputLinks'
import type { useJobActions } from './useJobActions'

type JobListProps = {
  jobsQ: ReturnType<typeof useJobsList>
  filterState: string
  setFilterState: (v: string) => void
  groupFilter: 'all' | 'active' | 'terminal'
  setGroupFilter: (v: 'all' | 'active' | 'terminal') => void
  actions: ReturnType<typeof useJobActions>
  onOpenForm: () => void
  children?: ReactNode
}

export function JobList({ jobsQ, filterState, setFilterState, groupFilter, setGroupFilter, actions, onOpenForm, children }: JobListProps) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { list, jobs, count, activeCount, terminalCount, stateCounts } = jobsQ
  const { cancel, resume, confirmCancelId, setConfirmCancelId, confirmResumeId, setConfirmResumeId } = actions
  const [search, setSearch] = useState('')

  const versionDisplayMap = useVersionModelDisplay(jobs.flatMap((j) => [
    typeof j.baseVersionId === 'string' ? j.baseVersionId : null,
    typeof j.outputVersionId === 'string' ? j.outputVersionId : null,
  ]))
  const datasetsQ = useOrgQuery(datasetsKeys.list, (orgId) => fetchDatasets(orgId), { enabled: jobs.length > 0 })
  const datasetNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const d of datasetsQ.data?.datasets ?? []) map.set(String(d.id), String(d.name ?? d.id))
    return map
  }, [datasetsQ.data])

  const filteredJobs = useMemo(() => {
    const byGroup = groupFilter === 'active'
      ? jobs.filter((j) => isTrainingActive(j.state))
      : groupFilter === 'terminal'
        ? jobs.filter((j) => isTrainingTerminal(j.state))
        : jobs
    const q = search.trim().toLowerCase()
    if (!q) return byGroup
    return byGroup.filter((j) => {
      const jr = j as unknown as Record<string, unknown>
      return (
        String(jr.id ?? '').toLowerCase().includes(q) ||
        String(jr.baseModelId ?? '').toLowerCase().includes(q) ||
        String(jr.datasetId ?? '').toLowerCase().includes(q) ||
        String(jr.method ?? '').toLowerCase().includes(q)
      )
    })
  }, [jobs, groupFilter, search])

  const resumeTarget = confirmResumeId ? jobs.find((j) => String(j.id) === confirmResumeId) : undefined
  const resumeSpent = resumeTarget?.resume.count ?? 0
  const resumeCeiling = resumeTarget?.resume.limit ?? 0
  if (children) return children
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-enterprise-border bg-enterprise-bg px-4 py-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('consoleUx.training.searchPlaceholder')}
          aria-label={t('consoleUx.training.searchPlaceholder')}
          className="h-8 w-56 text-xs focus-visible:ring-enterprise-indigo"
        />
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('training.filterGroupAria')}>
          <button
            type="button"
            onClick={() => setGroupFilter('all')}
            aria-pressed={groupFilter === 'all'}
            className={`inline-flex min-h-7 items-center rounded-full border px-3 py-0.5 text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${groupFilter === 'all' ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:bg-enterprise-strong' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
          >
            {t('training.filter.all')} ({formatCount(count, locale)})
          </button>
          <button
            type="button"
            onClick={() => setGroupFilter('active')}
            aria-pressed={groupFilter === 'active'}
            className={`inline-flex min-h-7 items-center rounded-full border px-3 py-0.5 text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${groupFilter === 'active' ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:bg-enterprise-strong' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
          >
            {t('training.filter.active')} ({formatCount(activeCount, locale)})
          </button>
          <button
            type="button"
            onClick={() => setGroupFilter('terminal')}
            aria-pressed={groupFilter === 'terminal'}
            className={`inline-flex min-h-7 items-center rounded-full border px-3 py-0.5 text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${groupFilter === 'terminal' ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:bg-enterprise-strong' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
          >
            {t('training.filter.terminal')} ({formatCount(terminalCount, locale)})
          </button>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Select
            id="training-state-select-bar"
            value={filterState}
            onChange={(e) => setFilterState(e.target.value)}
            aria-label={t('training.form.serverStateFilter')}
            className="h-8 w-44 text-xs"
          >
            <option value="">{t('training.allStates')} ({formatCount(count, locale)})</option>
            {[...TRAINING_ACTIVE_STATES, ...TRAINING_TERMINAL_STATES].map((st) => (
              <option key={st} value={st}>
                {t(`training.states.${st}`, { defaultValue: st })} ({formatCount(stateCounts[st] ?? 0, locale)})
              </option>
            ))}
          </Select>
          {filterState || search ? (
            <Button type="button" size="sm" variant="ghost" onClick={() => { setFilterState(''); setSearch('') }} className="h-8 text-xs">
              {t('common.clear')}
            </Button>
          ) : null}
        </div>
      </div>

      {list.isLoading ? (
        <ListSkeleton count={3} />
      ) : list.isError ? (
        <ListError message={formatApiError(list.error, t('training.list.failedTitle'))} onRetry={() => list.refetch()} />
      ) : jobs.length === 0 ? (
        filterState || groupFilter !== 'all' ? (
          <ListEmpty
            variant="filtered"
            illustration="search"
            title={t('training.empty.noMatchingJobs')}
            description={filterState ? t('training.list.noMatchingDesc', { state: t(`training.states.${filterState}`, { defaultValue: filterState }) }) : groupFilter !== 'all' ? t('training.list.groupNoMatching', { group: t(`training.filter.${groupFilter}`) }) : t('training.noMatchingJobs')}
            onClearFilters={() => {
              setFilterState('')
              setGroupFilter('all')
              setSearch('')
            }}
          />
        ) : (
          <ListEmpty
            illustration="training"
            title={t('training.empty.noJobsYet')}
            description={t('training.list.noJobsDesc')}
            action={
              <Button type="button" onClick={onOpenForm} className="rounded-full">
                {t('training.empty.submitFirst')}
              </Button>
            }
          />
        )
      ) : filteredJobs.length === 0 ? (
        <ListEmpty
          variant="filtered"
          illustration="search"
          title={t('training.empty.noMatchingJobs')}
          description={t('training.clientFilterNoResult', { filter: search || groupFilter, count: formatCount(count, locale) })}
          onClearFilters={() => {
            setGroupFilter('all')
            setSearch('')
          }}
        />
      ) : (
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border motion-list">
          {filteredJobs.map((j, idx) => {
            const jr = j as unknown as Record<string, unknown>
            const jId = String(jr.id ?? `job-${idx}`)
            const jState = String(jr.state ?? 'unknown')
            const jMethod = String(jr.method ?? '—')
            const methodLabel = t(`training.methods.${jMethod}`, { defaultValue: jMethod })
            const quote = jr.quote as { priceCents?: number } | null | undefined
            const priceText = quote && typeof quote.priceCents === 'number'
              ? formatPrice(quote.priceCents / 100, { locale })
              : null
            const canCancel = TRAINING_CANCELLABLE_STATES.has(jState as TrainingState)
            const canResume = jState === 'failed' && j.resume.count < j.resume.limit
            const outputVersionId = typeof jr.outputVersionId === 'string' && jr.outputVersionId ? jr.outputVersionId : null
            const baseModelId = typeof jr.baseModelId === 'string' && jr.baseModelId ? jr.baseModelId : null
            const baseVersionId = typeof jr.baseVersionId === 'string' && jr.baseVersionId ? jr.baseVersionId : null
            const baseDisplay = baseVersionId ? versionDisplayMap.get(baseVersionId) : undefined
            const outputDisplay = outputVersionId ? versionDisplayMap.get(outputVersionId) : undefined
            const datasetName = typeof jr.datasetId === 'string' ? (datasetNameById.get(jr.datasetId) ?? shortId(jr.datasetId)) : null
            const compareLabel = `${t('consoleUx.handoff.compareVsBase')}：${baseDisplay ?? (baseVersionId ? shortId(baseVersionId) : '—')} → ${outputDisplay ?? (outputVersionId ? shortId(outputVersionId) : '—')}`
            const failureKind = jr.error ? classifyTrainingFailure(String(jr.error)) : null
            const nextStepText = jState === 'failed'
              ? t('training.list.nextFailed')
              : isTrainingActive(jState as TrainingState)
                ? t('training.list.nextRunning')
                : null
            const title = baseDisplay && outputDisplay ? `${baseDisplay} → ${outputDisplay}` : baseDisplay ? `${baseDisplay} · ${methodLabel}` : methodLabel
            const descriptionParts = [
              baseDisplay && outputDisplay ? methodLabel : null,
              priceText ? `${t('trainingDetail.quote.price')} ${priceText}` : null,
            ].filter(Boolean)
            const num = String(idx + 1).padStart(2, '0')
            return (
              <NumberedRow key={jId} num={num} title={title} description={descriptionParts.join(' · ')} href={`/training/${jId}`}>
                <span className="flex flex-wrap items-center gap-1.5">
                  {(() => {
                    const h = humanStateLabel(jState, { t, domain: 'training' })
                    return (
                      <Badge variant={stateBadge(jState)} className="font-mono text-xs tabular-nums" title={jState}>{h.label}</Badge>
                    )
                  })()}
                  <span className="ml-1 inline-flex flex-wrap items-center gap-1">
                    {jState === 'completed' && outputVersionId ? (
                      <>
                        {baseVersionId ? (
                          <Link
                            to={compareOutputUrl(outputVersionId, baseVersionId, j)}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={compareLabel}
                            title={compareLabel}
                            className="inline-flex h-7 items-center rounded-full bg-enterprise-indigo px-3 text-xs font-medium tabular-nums text-enterprise-on-accent hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                          >
                            {t('consoleUx.handoff.compareVsBase')}
                          </Link>
                        ) : null}
                        <Link
                          to={deployVersionUrl(baseModelId, outputVersionId, j)}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex h-7 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                        >
                          {t('consoleUx.handoff.deployOutput')}
                        </Link>
                      </>
                    ) : null}
                    <Link to={`/training/${jId}`} onClick={(e) => e.stopPropagation()} className="inline-flex h-7 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('training.list.detail')}</Link>
                    {canCancel && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          setConfirmCancelId(jId)
                        }}
                        className="inline-flex h-7 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                      >{t('training.list.cancel')}</button>
                    )}
                    {canResume && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          setConfirmResumeId(jId)
                        }}
                        title={t('training.list.resumeTitle')}
                        className="inline-flex h-7 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                      >{t('training.list.resume')}</button>
                    )}
                  </span>
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-1 text-xs text-enterprise-muted">
                  {!baseDisplay && baseVersionId ? (
                    <><span>{t('training.list.base')}</span> <span className="text-enterprise-text">{shortId(baseVersionId)}</span><span aria-hidden="true">·</span></>
                  ) : null}
                  {outputVersionId && !outputDisplay ? (
                    <><span>{t('training.list.candidate')}</span> <span className="text-enterprise-text">{shortId(outputVersionId)}</span><span aria-hidden="true">·</span></>
                  ) : null}
                  <span>{t('training.list.dataset')}</span> <span className="text-enterprise-text">{datasetName ?? '—'}</span>
                  {nextStepText ? <><span aria-hidden="true">·</span> <span>{nextStepText}</span></> : null}
                </span>
                {jr.error ? (
                  <span className="mt-1 block text-xs text-enterprise-danger">
                    {failureKind && failureKind !== 'generic'
                      ? t(`training.list.failureKind.${failureKind}`)
                      : <>{t('common.error')}: {t('trainingDetail.unknownFailure')}</>}
                  </span>
                ) : null}
                <details className="mt-1 text-xs text-enterprise-subtle">
                  <summary className="cursor-pointer hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('training.list.idsDetails')}</summary>
                  <span className="mt-1 flex flex-wrap items-center gap-1">
                    <span>{t('training.list.job')}</span><CopyableId id={jId} />
                    <span>{t('training.list.base')}</span><CopyableId id={jr.baseModelId} /><CopyableId id={jr.baseVersionId} />
                    <span>{t('training.list.dataset')}</span><CopyableId id={jr.datasetId} />
                    {jr.outputVersionId ? <><span>{t('training.list.output')}</span><CopyableId id={jr.outputVersionId} /></> : null}
                  </span>
                </details>
              </NumberedRow>
            )
          })}
        </BlueprintGrid>
      )}

      <ConfirmDialog
        open={!!confirmCancelId}
        onOpenChange={(open) => {
          if (!open) setConfirmCancelId(null)
        }}
        title={t('training.confirm.cancelTitle')}
        description={t('training.confirm.cancelDesc', { id: confirmCancelId ?? '' })}
        confirmText={t('training.confirm.confirmText', { id: shortId(confirmCancelId) })}
        cancelText={t('training.confirm.cancelText')}
        variant="destructive"
        requirePhrase={CONFIRM_TOKEN.cancel}
        loading={cancel.isPending}
        onConfirm={() => {
          if (confirmCancelId) cancel.mutate(confirmCancelId)
          setConfirmCancelId(null)
        }}
        onCancel={() => setConfirmCancelId(null)}
      />
      <ConfirmDialog
        open={!!confirmResumeId}
        onOpenChange={(open) => {
          if (!open) setConfirmResumeId(null)
        }}
        title={t('trainingDetail.resumeConfirmTitle')}
        description={[t('trainingDetail.resumeConfirmDesc', { current: resumeSpent, max: resumeCeiling }), resumeTarget?.error && ['oom', 'quota'].includes(classifyTrainingFailure(String(resumeTarget.error))) ? t('trainingDetail.resumeConfirmServerDecides') : null].filter(Boolean).join(' ')}
        confirmText={t('trainingDetail.resume')}
        cancelText={t('common.cancel')}
        variant="default"
        loading={resume.isPending}
        onConfirm={() => {
          if (confirmResumeId) resume.mutate(confirmResumeId)
          setConfirmResumeId(null)
        }}
        onCancel={() => setConfirmResumeId(null)}
      />
    </>
  )
}
