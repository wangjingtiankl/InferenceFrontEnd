import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useLocale } from '@/stores/locale'
import { formatCount } from '@/lib/format'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { BlueprintGrid, BlueprintGridCell, NumberedRow } from '@/components/blueprint'
import { isTrainingActive, isTrainingTerminal } from '@/lib/states'
import { useTranslation } from 'react-i18next'
import { METHOD_TITLES } from './constants'
import type { useJobsList } from './useJobsList'
import type { useJobActions } from './useJobActions'

type JobListProps = {
  jobsQ: ReturnType<typeof useJobsList>
  filterState: string
  setFilterState: (v: string) => void
  groupFilter: 'all' | 'active' | 'terminal'
  setGroupFilter: (v: 'all' | 'active' | 'terminal') => void
  actions: ReturnType<typeof useJobActions>
  children?: ReactNode
}

export function JobList({ jobsQ, filterState, setFilterState, groupFilter, setGroupFilter, actions, children }: JobListProps) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { list, jobs, count, activeCount, terminalCount } = jobsQ
  const { cancel, resume, confirmCancelId, setConfirmCancelId } = actions

  const filteredJobs = useMemo(() => {
    if (groupFilter === 'active') return jobs.filter((j) => isTrainingActive(j.state))
    if (groupFilter === 'terminal') return jobs.filter((j) => isTrainingTerminal(j.state))
    return jobs
  }, [jobs, groupFilter])

  return (
    <>
      {/* state filter — chip group (client-side) + count badges */}
      <div className="flex flex-wrap items-center gap-2 border-b border-enterprise-border bg-enterprise-bg px-4 py-3">
        <span className="font-mono text-xs text-enterprise-muted">{t('common.filter')}</span>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('training.filterGroupAria')}>
          <button
            type="button"
            onClick={() => setGroupFilter('all')}
            aria-pressed={groupFilter === 'all'}
            className={`inline-flex min-h-7 items-center rounded-full border px-3 py-0.5 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${groupFilter === 'all' ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:bg-[#6366F1]/90' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
          >
            {t('training.filter.all')} {count > 0 ? `(${formatCount(count, locale)})` : ''}
          </button>
          <button
            type="button"
            onClick={() => setGroupFilter('active')}
            aria-pressed={groupFilter === 'active'}
            className={`inline-flex min-h-7 items-center rounded-full border px-3 py-0.5 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${groupFilter === 'active' ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:bg-[#6366F1]/90' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
          >
            {t('training.filter.active')}({formatCount(activeCount, locale)})
          </button>
          <button
            type="button"
            onClick={() => setGroupFilter('terminal')}
            aria-pressed={groupFilter === 'terminal'}
            className={`inline-flex min-h-7 items-center rounded-full border px-3 py-0.5 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${groupFilter === 'terminal' ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:bg-[#6366F1]/90' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
          >
            {t('training.filter.terminal')}({formatCount(terminalCount, locale)})
          </button>
        </div>
      </div>

      {children}

      {/* list states */}
      {list.isLoading ? (
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          {[0, 1, 2].map((i) => (
            <BlueprintGridCell key={i} className="bg-enterprise-surface p-4">
              <div className="flex items-center gap-4">
                <span className="h-4 w-8 shrink-0 animate-pulse rounded-full bg-enterprise-border motion-reduce:animate-none" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-40 animate-pulse rounded-full bg-enterprise-border motion-reduce:animate-none" />
                  <div className="h-3 w-56 animate-pulse rounded-full bg-enterprise-border motion-reduce:animate-none" />
                </div>
              </div>
            </BlueprintGridCell>
          ))}
        </BlueprintGrid>
      ) : list.isError ? (
        <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
          <p className="font-mono text-sm font-medium text-enterprise-text">{t('training.list.failedTitle')}</p>
          <p className="mt-1 font-mono text-xs leading-5 text-enterprise-muted">{t('training.list.failedDesc')}</p>
          <p className="mt-1 font-mono text-xs break-all text-enterprise-muted">{list.error instanceof Error ? list.error.message : t('common.failed')}</p>
          <button type="button" onClick={() => list.refetch()} className="mt-3 inline-flex min-h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('training.retry')}</button>
        </div>
      ) : jobs.length === 0 ? (
        filterState || groupFilter !== 'all' ? (
          <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
            <p className="font-mono text-sm font-medium text-enterprise-text">{t('training.empty.noMatchingJobs')}</p>
            <p className="mt-1 text-xs leading-5 text-enterprise-muted">{filterState ? t('training.list.noMatchingDesc', { state: filterState }) : groupFilter !== 'all' ? t('training.list.groupNoMatching', { group: groupFilter }) : t('training.noMatchingJobs')}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => setFilterState('')} className="inline-flex min-h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('training.clearServerFilter')}</button>
              <button type="button" onClick={() => setGroupFilter('all')} className="inline-flex min-h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('training.clearClientFilter')}</button>
            </div>
          </div>
        ) : (
          <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-8 text-center">
            <p className="font-mono text-sm font-medium text-enterprise-text">{t('training.empty.noJobsYet')}</p>
            <p className="mt-1 max-w-[60ch] mx-auto text-xs leading-5 text-enterprise-muted">{t('training.list.noJobsDesc')}</p>
            <button type="button" onClick={() => document.getElementById('training-model-select')?.focus()} className="mt-4 inline-flex min-h-9 items-center rounded-full bg-enterprise-inverse px-5 text-xs font-medium tabular-nums text-enterprise-on-inverse hover:bg-[#FAFAFA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('training.empty.submitFirst')}</button>
          </div>
        )
      ) : filteredJobs.length === 0 ? (
        <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
          <p className="font-mono text-sm font-medium text-enterprise-text">{t('training.empty.noMatchingJobs')}</p>
          <p className="mt-1 text-xs leading-5 text-enterprise-muted">{t('training.clientFilterNoResult', { filter: groupFilter, count: formatCount(count, locale) })}</p>
          <button type="button" onClick={() => setGroupFilter('all')} className="mt-3 inline-flex min-h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('training.empty.clearFilter')}</button>
        </div>
      ) : (
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border motion-list">
          {filteredJobs.map((j, idx) => {
            const jr = j as unknown as Record<string, unknown>
            const jId = String(jr.id ?? `job-${idx}`)
            const jState = String(jr.state ?? 'unknown')
            const jMethod = String(jr.method ?? '—')
            const title = METHOD_TITLES[jMethod] ?? jMethod
            const canCancel = ['queued', 'provisioning', 'initializing', 'running', 'checkpointing'].includes(jState)
            const canResume = jState === 'failed'
            const num = String(idx + 1).padStart(2, '0')
            return (
              <NumberedRow key={jId} num={num} title={title} description={`${jMethod} · ${String(jr.gpuType ?? '—')}×${String(jr.gpuCount ?? '—')}`} href={`/training/${jId}`}>
                <span className="flex flex-wrap items-center gap-1.5">
                  {(() => {
                    // 训练域状态词（failed → 训练失败，与部署域「未就绪」区分）；错误原因已在行尾展示
                    const h = humanStateLabel(jState, { t, domain: 'training' })
                    return (
                      <Badge variant={stateBadge(jState)} className="font-mono text-xs tabular-nums" title={jState}>{h.label}</Badge>
                    )
                  })()}
                  <span className="font-mono text-xs tabular-nums text-enterprise-muted">{String(jr.gpuType ?? '—')}×{String(jr.gpuCount ?? '—')}</span>
                  <span aria-hidden="true" className="text-enterprise-muted">·</span>
                  <span className="font-mono text-xs text-enterprise-muted">{jMethod}</span>
                  <span className="ml-1 inline-flex items-center gap-1">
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
                          resume.mutate(jId)
                        }}
                        title={t('training.list.resumeTitle')}
                        className="inline-flex h-7 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                      >{t('training.list.resume')}</button>
                    )}
                  </span>
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-1 font-mono text-xs">
                  <span>{t('training.list.base')}</span> <CopyableId id={jr.baseModelId} /> <span>/</span> <CopyableId id={jr.baseVersionId} /> <span aria-hidden="true">·</span> <span>{t('training.list.dataset')}</span> <CopyableId id={jr.datasetId} />
                  {jr.outputVersionId ? (
                    <>
                      <span aria-hidden="true">→</span> <span>{t('training.list.output')}</span> <CopyableId id={jr.outputVersionId} />
                    </>
                  ) : null}
                  {jr.error ? <span className="break-all text-enterprise-danger">{String(jr.error)}</span> : null}
                </span>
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
        confirmText={t('training.confirm.confirmText')}
        cancelText={t('training.confirm.cancelText')}
        variant="destructive"
        loading={cancel.isPending}
        onConfirm={() => {
          if (confirmCancelId) cancel.mutate(confirmCancelId)
          setConfirmCancelId(null)
        }}
        onCancel={() => setConfirmCancelId(null)}
      />
    </>
  )
}
