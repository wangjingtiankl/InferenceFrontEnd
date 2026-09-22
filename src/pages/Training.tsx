import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { useLocale } from '@/stores/locale'
import { formatCount } from '@/lib/format'
import { PageHeader } from '@/components/PageHeader'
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
  const { activeOrgId } = useOrg()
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

  if (!activeOrgId) {
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="training.title"
            actions={<span className="inline-flex items-center rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 py-0.5 font-mono text-xs tabular-nums text-enterprise-text">{t('training.jobsCount', { count: formatCount(0, locale) })}</span>}
          />
        </div>
        <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-8 text-center">
          <p className="font-mono text-sm font-medium text-enterprise-text">{t('training.noOrgTitle')}</p>
          <p className="mt-1 font-mono text-xs leading-5 text-enterprise-muted">{t('training.noOrgDesc')}</p>
          <a href="/" className="mt-4 inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('training.selectOrg')}</a>
        </div>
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
                <span className="inline-flex items-center rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 py-0.5 font-mono text-xs tabular-nums text-enterprise-text">{t('training.jobsCount', { count: formatCount(count, locale) })}</span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 py-1 font-mono text-xs tabular-nums text-enterprise-muted">
                  <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 rounded-full motion-reduce:animate-none ${isPolling ? 'bg-enterprise-indigo landing-status-pulse' : 'bg-enterprise-border'}`} />
                  <span className="min-w-[3ch] text-center">{isPolling ? t('training.live') : t('training.idle')}</span>
                </span>
                <span className="sr-only" aria-live="polite" aria-atomic="true">
                  {isPolling ? t('training.polling', { ms: TRAINING_POLL_MS }) : t('training.pollingPaused')}
                </span>
                {tab !== 'quantize' ? (
                  <button
                    type="button"
                    onClick={() => (formOpen ? setFormOpen(false) : openForm())}
                    aria-expanded={formOpen}
                    aria-controls="training-form-panel"
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-enterprise-inverse px-4 font-mono text-xs font-medium tabular-nums text-enterprise-on-inverse hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                  >
                    <span aria-hidden="true">{formOpen ? '−' : '+'}</span>
                    {t('training.submit.title')}
                  </button>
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
            className={`relative inline-flex min-h-10 items-center border-b-2 px-3 font-mono text-xs font-medium tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${tab !== 'quantize' ? 'border-enterprise-indigo text-enterprise-text' : 'border-transparent text-enterprise-muted hover:text-enterprise-text'}`}
          >
            {t('training.tabs.jobs')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'quantize'}
            onClick={() => setTab('quantize')}
            className={`relative inline-flex min-h-10 items-center border-b-2 px-3 font-mono text-xs font-medium tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${tab === 'quantize' ? 'border-enterprise-indigo text-enterprise-text' : 'border-transparent text-enterprise-muted hover:text-enterprise-text'}`}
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
