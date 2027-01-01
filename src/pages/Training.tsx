import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useOrgQuery } from '@/lib/queries'
import { evalsKeys, fetchEvalRuns } from '@/lib/resources/evals'
import { useOrgGuard } from '@/components/OrgGuard'
import { useLocale } from '@/stores/locale'
import { formatCount } from '@/lib/format'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ChevronDown } from 'lucide-react'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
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
  const orgGuard = useOrgGuard({ titleKey: 'training.noOrgTitle', descKey: 'training.noOrgDesc', illustration: 'training' })
  const [searchParams, setSearchParams] = useSearchParams()
  const filterState = searchParams.get('state') ?? ''
  const setFilterState = (v: string) => {
    const next = new URLSearchParams(searchParams)
    if (v) next.set('state', v)
    else next.delete('state')
    setSearchParams(next, { replace: true })
  }

  const [groupFilter, setGroupFilter] = useState<'all' | 'active' | 'terminal'>('all')
  const [formOpen, setFormOpen] = useState(
    () => !!(searchParams.get('datasetId') || searchParams.get('modelId') || searchParams.get('new')),
  )
  const openForm = () => {
    setFormOpen(true)
    requestAnimationFrame(() => document.getElementById('training-model-select')?.focus())
  }

  useEffect(() => {
    if (!searchParams.get('new')) return
    // oxlint-disable-next-line react/set-state-in-effect -- syncing URL query param
    setFormOpen(true)
    const next = new URLSearchParams(searchParams)
    next.delete('new')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const form = useJobForm()
  const evaluations = useOrgQuery(evalsKeys.runs, id => fetchEvalRuns(id), { enabled: formOpen && !!form.datasetId })
  const evaluated = evaluations.data?.runs.find(run => run.datasetId === form.datasetId)
  const actions = useJobActions()
  const jobsQ = useJobsList(filterState)
  const { count, isPolling } = jobsQ

  if (orgGuard.state !== 'ready') {
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="training.title"
            actions={<Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">{t('training.jobsCount', { count: formatCount(0, locale) })}</Badge>}
          />
        </div>
        {orgGuard.node}
      </BlueprintShell>
    )
  }

  return (
    <BlueprintShell>
      <div className="space-y-0">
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
                <Button
                  type="button"
                  variant={formOpen ? 'secondary' : 'default'}
                  size="sm"
                  onClick={() => (formOpen ? setFormOpen(false) : openForm())}
                  aria-expanded={formOpen}
                  aria-controls="training-form-panel"
                  className="shrink-0 gap-1.5"
                >
                  {formOpen ? t('studio.backList') : t('training.submit.title')}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${formOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </Button>
              </>
            }
          />
        </div>

        <JobList jobsQ={jobsQ} filterState={filterState} setFilterState={setFilterState} groupFilter={groupFilter} setGroupFilter={setGroupFilter} actions={actions} onOpenForm={openForm}>
          {formOpen ? (
            <div id="training-form-panel">
              {evaluated && <Link to={`/eval/${evaluated.id}`} className="block border-l-4 border-enterprise-warning bg-enterprise-bg p-3 text-sm">{t('studio.trainingRisk')} →</Link>}
              <JobForm form={form} actions={actions} stateCounts={jobsQ.stateCounts} filterState={filterState} setFilterState={setFilterState} />
            </div>
          ) : null}
        </JobList>
      </div>
    </BlueprintShell>
  )
}
