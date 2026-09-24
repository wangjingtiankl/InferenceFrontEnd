import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { useLocale } from '@/stores/locale'
import { formatCount } from '@/lib/format'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { ListError } from '@/components/ui/list-row'
import { ChevronDown } from '@/components/ui/icon'
import { BlueprintShell } from '@/components/blueprint'
import { QuantizePanel } from '@/components/QuantizePanel'
import { TRAINING_POLL_MS } from '@/lib/constants'
import { useTranslation } from 'react-i18next'
import { useJobForm } from './training/useJobForm'
import { useJobActions } from './training/useJobActions'
import { useJobsList } from './training/useJobsList'
import { JobForm } from './training/JobForm'
import { JobList } from './training/JobList'

export function Training() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId, orgs, error: orgsError, refresh: refreshOrgs } = useOrg()
  const [searchParams, setSearchParams] = useSearchParams()
  const filterState = searchParams.get('state') ?? ''
  const setFilterState = (v: string) => {
    const next = new URLSearchParams(searchParams)
    if (v) next.set('state', v)
    else next.delete('state')
    setSearchParams(next, { replace: true })
  }

  const tab = searchParams.get('tab') ?? 'jobs'
  const setTab = (v: string) => {
    const next = new URLSearchParams(searchParams)
    if (!v || v === 'jobs') next.delete('tab')
    else next.set('tab', v)
    setSearchParams(next, { replace: true })
  }

  const [groupFilter, setGroupFilter] = useState<'all' | 'active' | 'terminal'>('all')
  // 提交表单收进可折叠面板 — 列表上移为主区；空态 CTA / 页头按钮展开；深链预选时默认展开
  const [formOpen, setFormOpen] = useState(() => !!searchParams.get('datasetId'))
  const openForm = () => {
    setFormOpen(true)
    requestAnimationFrame(() => document.getElementById('training-model-select')?.focus())
  }

  const form = useJobForm()
  const actions = useJobActions({
    baseModelId: form.baseModelId,
    baseVersionId: form.baseVersionId,
    datasetId: form.datasetId,
    method: form.method,
    gpuType: form.gpuType,
    gpuCount: form.gpuCount,
  })
  const jobsQ = useJobsList(filterState)
  const { count, isPolling } = jobsQ

  // Org list fetch failed with nothing usable cached — retry before any
  // org-scoped content; a stale-but-usable orgs list is not blocked.
  if (!activeOrgId || (orgsError && orgs.length === 0)) {
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="training.title"
            actions={<Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">{t('training.jobsCount', { count: formatCount(0, locale) })}</Badge>}
          />
        </div>
        {orgsError ? (
          <ListError message={orgsError} onRetry={refreshOrgs} className="m-4" />
        ) : (
        <EmptyState
          illustration="training"
          title={t('training.noOrgTitle')}
          description={t('training.noOrgDesc')}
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

  return (
    <BlueprintShell>
      <div className="space-y-0">
        {/* header — title + live indicator */}
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="training.title"
            actions={
              <>
                <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">{t('training.jobsCount', { count: formatCount(count, locale) })}</Badge>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 py-1 text-xs tabular-nums text-enterprise-muted">
                  <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 rounded-full motion-reduce:animate-none ${isPolling ? 'bg-enterprise-indigo landing-status-pulse' : 'bg-enterprise-border'}`} />
                  <span className="min-w-[3ch] text-center">{isPolling ? t('training.live') : t('training.idle')}</span>
                </span>
                <span className="sr-only" aria-live="polite" aria-atomic="true">
                  {isPolling ? t('training.polling', { ms: TRAINING_POLL_MS }) : t('training.pollingPaused')}
                </span>
                {tab !== 'quantize' ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => (formOpen ? setFormOpen(false) : openForm())}
                    aria-expanded={formOpen}
                    aria-controls="training-form-panel"
                    className="shrink-0 gap-1.5"
                  >
                    {formOpen ? t('training.submit.collapse') : t('training.submit.title')}
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${formOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </Button>
                ) : null}
              </>
            }
          />
        </div>

        {/* tabs: 训练任务 | 模型瘦身 */}
        <div className="flex items-center gap-2 border-b border-enterprise-border bg-enterprise-bg px-4" role="tablist" aria-label={t('training.tabsAria')}>
          <button
            type="button"
            role="tab"
            aria-selected={tab !== 'quantize'}
            onClick={() => setTab('jobs')}
            className={`relative inline-flex min-h-10 items-center border-b-2 px-3 text-xs font-medium tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${tab !== 'quantize' ? 'border-enterprise-indigo text-enterprise-text' : 'border-transparent text-enterprise-muted hover:text-enterprise-text'}`}
          >
            {t('training.tabs.jobs')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'quantize'}
            onClick={() => setTab('quantize')}
            className={`relative inline-flex min-h-10 items-center border-b-2 px-3 text-xs font-medium tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${tab === 'quantize' ? 'border-enterprise-indigo text-enterprise-text' : 'border-transparent text-enterprise-muted hover:text-enterprise-text'}`}
          >
            {t('training.tabs.quantize')}
          </button>
        </div>

        {tab === 'quantize' ? (
          <div className="p-4">
            <QuantizePanel />
          </div>
        ) : (
          <JobList jobsQ={jobsQ} filterState={filterState} setFilterState={setFilterState} groupFilter={groupFilter} setGroupFilter={setGroupFilter} actions={actions} onOpenForm={openForm}>
            {formOpen ? (
              <div id="training-form-panel">
                <JobForm form={form} actions={actions} stateCounts={jobsQ.stateCounts} filterState={filterState} setFilterState={setFilterState} />
              </div>
            ) : null}
          </JobList>
        )}
      </div>
    </BlueprintShell>
  )
}
