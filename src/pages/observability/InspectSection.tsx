import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { formatApiError } from '@/lib/api'
import { useOrgQuery } from '@/lib/queries'
import { observabilityKeys, fetchObservabilityDeployment, fetchObservabilityTraining } from '@/lib/resources/observability'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { JsonViewer } from '@/components/JsonViewer'
import { DetailList } from '@/components/DetailList'
import { shortIdMiddle, formatDateTimeLocale } from '@/lib/unwrap'
import { formatCount } from '@/lib/format'
import { formatDeclaredSpec, readDeclaredSpec } from '@/lib/declaredSpec'
import { CopyableId } from '@/components/CopyableId'
import { ListSkeleton, ListError } from '@/components/ui/list-row'
import { EmptyState } from '@/components/ui/empty-state'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { TerminalCardDark } from '@/components/blueprint/TerminalCard'
import { useLocale } from '@/stores/locale'
import { useTranslation } from 'react-i18next'
import type { Deployment, TrainingJob } from '@/types/api'

export function InspectSection({ deploymentOptions, jobOptions }: { deploymentOptions: Deployment[]; jobOptions: TrainingJob[] }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const [searchParams, setSearchParams] = useSearchParams()

  const committedDeploymentId = searchParams.get('deploymentId') ?? ''
  const committedJobId = searchParams.get('jobId') ?? ''

  const [deploymentDraft, setDeploymentDraft] = useState(committedDeploymentId)
  const [jobDraft, setJobDraft] = useState(committedJobId)
  const [pickerFilter, setPickerFilter] = useState('')

  useEffect(() => {
    setDeploymentDraft(searchParams.get('deploymentId') ?? '')
    setJobDraft(searchParams.get('jobId') ?? '')
  }, [searchParams])

  const updateParams = (patch: Record<string, string | null | undefined>) => {
    const next = new URLSearchParams(searchParams)
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === '') next.delete(k)
      else next.set(k, v)
    }
    setSearchParams(next)
  }

  const handleDeploymentFetch = () => {
    const trimmed = deploymentDraft.trim()
    updateParams({ deploymentId: trimmed || null })
  }

  const handleTrainingFetch = () => {
    const trimmed = jobDraft.trim()
    updateParams({ jobId: trimmed || null })
  }

  const deployment = useOrgQuery(
    observabilityKeys.deployment(committedDeploymentId),
    (orgId) => fetchObservabilityDeployment(orgId, committedDeploymentId),
    { enabled: committedDeploymentId !== '' },
  )

  const training = useOrgQuery(
    observabilityKeys.training(committedJobId),
    (orgId) => fetchObservabilityTraining(orgId, committedJobId),
    { enabled: committedJobId !== '' },
  )

  const filteredDeployments = useMemo(() => {
    const f = pickerFilter.toLowerCase().trim()
    if (!f) return deploymentOptions.slice(0, 10)
    return deploymentOptions
      .filter((d) => d.name.toLowerCase().includes(f) || d.id.toLowerCase().includes(f) || d.state.toLowerCase().includes(f))
      .slice(0, 10)
  }, [deploymentOptions, pickerFilter])

  const filteredJobs = useMemo(() => {
    const f = pickerFilter.toLowerCase().trim()
    if (!f) return jobOptions.slice(0, 10)
    return jobOptions
      .filter((j) => j.method.toLowerCase().includes(f) || j.id.toLowerCase().includes(f) || j.state.toLowerCase().includes(f))
      .slice(0, 10)
  }, [jobOptions, pickerFilter])

  const renderDeploymentBody = () => {
    if (committedDeploymentId === '') {
      return (
        <EmptyState
          illustration="deployments"
          title={t('observability.enterDeploymentAndFetch')}
          description={t('observability.findItOn')}
          action={
            <Link to="/deployments" className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              {t('observability.deploymentsLink')}
            </Link>
          }
        />
      )
    }
    if (deployment.isLoading) return <ListSkeleton count={3} />
    if (deployment.isError) return <ListError message={formatApiError(deployment.error, String(deployment.error))} onRetry={() => void deployment.refetch()} />
    const d = deployment.data
    if (!d)
      return (
        <EmptyState
          illustration="deployments"
          title={t('observability.noDataForDeployment')}
          action={
            <Link to="/deployments" className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              {t('observability.checkDeploymentsList')}
            </Link>
          }
        />
      )
    const depState = humanStateLabel(d.state, { t, domain: 'deployment' })
    const declaredSpec = readDeclaredSpec(d)
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 border border-enterprise-border bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums">
          <Badge variant={stateBadge(d.state)} title={depState.hint ? `${depState.label} · ${depState.hint}` : d.state}>{depState.label}</Badge>
          <Badge variant="outline">{t(`observability.health.${d.health}`, { defaultValue: d.health })}</Badge>
          <span className="font-medium tabular-nums text-enterprise-text">{d.name}</span>
          <CopyableId id={d.deploymentId} len={8} monoClassName="tabular-nums" />
          <span className="ml-auto font-mono tabular-nums text-enterprise-muted">{formatDateTimeLocale(d.updatedAt, locale)}</span>
        </div>
        <DetailList
          items={[
            { key: 'endpoint', label: <span className="font-sans">{t('observability.fields.endpointUrl')}</span>, value: d.endpointUrl ?? '—' },
            { key: 'modelId', label: <span className="font-sans">{t('observability.fields.modelId')}</span>, value: <CopyableId id={d.modelId} len={12} /> },
            { key: 'versionId', label: <span className="font-sans">{t('observability.fields.versionId')}</span>, value: <CopyableId id={d.versionId} len={12} /> },
            // ADR-0052 / #47: the deployment row carries a purchase PROMISE, not
            // a machine — so the inspect view shows the declared spec (when the
            // row has one) instead of card type, parallelism and idle timeout.
            { key: 'declaredSpec', label: <span className="font-sans">{t('observability.fields.declaredSpec')}</span>, value: declaredSpec ? <span className="font-mono tabular-nums">{formatDeclaredSpec(declaredSpec)}</span> : '—' },
            { key: 'createdAt', label: <span className="font-sans">{t('observability.fields.createdAt')}</span>, value: formatDateTimeLocale(d.createdAt, locale) },
          ]}
        />
        <TerminalCardDark className="p-0 overflow-hidden">
          <div className="border-b border-enterprise-border px-3 py-2 font-mono text-xs tabular-nums text-white/70">{t('common.rawPayload')}</div>
          <div className="p-2">
            <JsonViewer data={deployment.data} defaultCollapsed={true} maxHeight="320px" />
          </div>
        </TerminalCardDark>
      </div>
    )
  }

  const renderTrainingBody = () => {
    if (committedJobId === '') {
      return (
        <EmptyState
          illustration="training"
          title={t('observability.enterJobAndFetch')}
          description={t('observability.findItOn')}
          action={
            <Link to="/training" className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              {t('observability.trainingLink')}
            </Link>
          }
        />
      )
    }
    if (training.isLoading) return <ListSkeleton count={3} />
    if (training.isError) return <ListError message={formatApiError(training.error, String(training.error))} onRetry={() => void training.refetch()} />
    const j = training.data?.job
    if (!j)
      return (
        <EmptyState
          illustration="training"
          title={t('observability.noDataForJob')}
          action={
            <Link to="/training" className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              {t('observability.checkTrainingList')}
            </Link>
          }
        />
      )
    const jobState = humanStateLabel(j.state, { t, domain: 'training' })
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 border border-enterprise-border bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums">
          <Badge variant={stateBadge(j.state, 'training')} title={jobState.hint ? `${jobState.label} · ${jobState.hint}` : j.state}>{jobState.label}</Badge>
          <CopyableId id={j.jobId} len={8} monoClassName="tabular-nums" />
          <span className="ml-auto font-mono tabular-nums text-enterprise-muted">{formatDateTimeLocale(j.updatedAt, locale)}</span>
        </div>
        <DetailList
          items={[
            { key: 'method', label: <span className="font-sans">{t('observability.fields.method')}</span>, value: j.method },
            { key: 'gpu', label: <span className="font-sans">{t('observability.fields.gpuTypeCount')}</span>, value: `${j.gpuType} ×${j.gpuCount}` },
            { key: 'datasetId', label: <span className="font-sans">{t('observability.fields.datasetId')}</span>, value: <CopyableId id={j.datasetId} len={12} /> },
            { key: 'outputVersionId', label: <span className="font-sans">{t('observability.fields.outputVersionId')}</span>, value: j.outputVersionId ? <CopyableId id={j.outputVersionId} len={12} /> : '—' },
            { key: 'elapsed', label: <span className="font-sans">{t('observability.fields.elapsed')}</span>, value: `${formatCount(Math.round(j.progress.elapsedSeconds), locale)}s` },
            { key: 'error', label: <span className="font-sans">{t('observability.fields.error')}</span>, value: j.error ?? '—' },
            { key: 'createdAt', label: <span className="font-sans">{t('observability.fields.createdAt')}</span>, value: formatDateTimeLocale(j.createdAt, locale) },
          ]}
        />
        <TerminalCardDark className="p-0 overflow-hidden">
          <div className="border-b border-enterprise-border px-3 py-2 font-mono text-xs tabular-nums text-white/70">{t('common.rawPayload')}</div>
          <div className="p-2">
            <JsonViewer data={training.data} defaultCollapsed={true} maxHeight="320px" />
          </div>
        </TerminalCardDark>
      </div>
    )
  }

  return (
    <>
      <div className="border-b border-enterprise-border bg-enterprise-bg px-4 py-3 space-y-3">
        <p className="text-xs tabular-nums text-enterprise-muted">
          {t('observability.usageIsDateScoped')} <span aria-hidden="true">·</span> {t('observability.deploymentTrainingIdScoped')}
        </p>
        <div className="space-y-1">
          <Label htmlFor="obs-picker-filter" className="text-xs tabular-nums font-medium">
            {t('observability.filterDeploymentsJobs')}
          </Label>
          <Input
            id="obs-picker-filter"
            placeholder={t('observability.filterByDeployment')}
            value={pickerFilter}
            onChange={(e) => setPickerFilter(e.target.value)}
            className="h-8 font-mono text-xs tabular-nums"
          />
        </div>
      </div>

      <BlueprintGrid cols={2} className="gap-px bg-enterprise-border border-0">
        <BlueprintGridCell className="bg-enterprise-surface">
          <div className="mb-3 flex items-center gap-2 border-b border-enterprise-border pb-2">
            <h3 className="text-sm font-semibold text-enterprise-text">{t('observability.deploymentTitle')}</h3>
            <span className="text-xs tabular-nums text-enterprise-muted">{t('observability.queryDeploymentById')}</span>
          </div>
          <details className="mb-3 border border-enterprise-border bg-enterprise-raised px-3 py-2">
            <summary className="cursor-pointer text-xs tabular-nums text-enterprise-muted">{t('observability.apiDetails')}</summary>
            <div className="mt-2">
              <CopyableId label={t('observability.interface')} value="/observability/deployments/:id" />
            </div>
          </details>
          {deploymentOptions.length > 0 ? (
            <div className="space-y-1 mb-3">
              <Label htmlFor="obs-deployment-picker" className="text-xs tabular-nums font-medium">
                {t('observability.recentDeployments')}
              </Label>
              <Select
                id="obs-deployment-picker"
                value={deploymentDraft}
                onChange={(e) => {
                  const v = e.target.value
                  setDeploymentDraft(v)
                  if (v) {
                    const next = new URLSearchParams(searchParams)
                    next.set('deploymentId', v)
                    setSearchParams(next)
                  }
                }}
                className="font-mono text-xs tabular-nums"
              >
                <option value="">{t('observability.pickRecent')}</option>
                {filteredDeployments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {shortIdMiddle(d.id)} · {d.name} · {humanStateLabel(d.state, { t, domain: 'deployment' }).label}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}
          <div className="space-y-1">
            <Label htmlFor="obs-deploymentId" className="text-xs tabular-nums font-medium">{t('observability.deploymentIdLabel')}</Label>
            <div className="flex gap-2">
              <Input
                id="obs-deploymentId"
                placeholder={t('observability.deploymentIdPlaceholder')}
                value={deploymentDraft}
                onChange={(e) => setDeploymentDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleDeploymentFetch()
                }}
                className="font-mono text-xs tabular-nums"
                aria-label={t('observability.deploymentIdLabel')}
              />
              <Button
                size="default"
                variant="outline"
                type="button"
                aria-label={t('observability.fetchDeploymentAria')}
                loading={deployment.isFetching || deployment.isPending}
                disabled={!deploymentDraft.trim()}
                onClick={handleDeploymentFetch}
                className="shrink-0 text-xs tabular-nums"
              >
                {deployment.isFetching || deployment.isPending ? t('observability.fetching') : t('observability.fetch')}
              </Button>
            </div>
          </div>
          <div className="mt-3">{renderDeploymentBody()}</div>
        </BlueprintGridCell>

        <BlueprintGridCell className="bg-enterprise-surface">
          <div className="mb-3 flex items-center gap-2 border-b border-enterprise-border pb-2">
            <h3 className="text-sm font-semibold text-enterprise-text">{t('observability.trainingTitle')}</h3>
            <span className="text-xs tabular-nums text-enterprise-muted">{t('observability.queryTrainingByJob')}</span>
          </div>
          <details className="mb-3 border border-enterprise-border bg-enterprise-raised px-3 py-2">
            <summary className="cursor-pointer text-xs tabular-nums text-enterprise-muted">{t('observability.apiDetails')}</summary>
            <div className="mt-2">
              <CopyableId label={t('observability.interface')} value="/observability/training/:id" />
            </div>
          </details>
          {jobOptions.length > 0 ? (
            <div className="space-y-1 mb-3">
              <Label htmlFor="obs-job-picker" className="text-xs tabular-nums font-medium">
                {t('observability.recentJobs')}
              </Label>
              <Select
                id="obs-job-picker"
                value={jobDraft}
                onChange={(e) => {
                  const v = e.target.value
                  setJobDraft(v)
                  if (v) {
                    const next = new URLSearchParams(searchParams)
                    next.set('jobId', v)
                    setSearchParams(next)
                  }
                }}
                className="font-mono text-xs tabular-nums"
              >
                <option value="">{t('observability.pickRecent')}</option>
                {filteredJobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {shortIdMiddle(j.id)} · {j.method ?? 'job'} · {humanStateLabel(j.state, { t, domain: 'training' }).label}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}
          <div className="space-y-1">
            <Label htmlFor="obs-jobId" className="text-xs tabular-nums font-medium">{t('observability.trainingJobIdLabel')}</Label>
            <div className="flex gap-2">
              <Input
                id="obs-jobId"
                placeholder={t('observability.trainingJobIdPlaceholder')}
                value={jobDraft}
                onChange={(e) => setJobDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleTrainingFetch()
                }}
                className="font-mono text-xs tabular-nums"
                aria-label={t('observability.trainingJobIdLabel')}
              />
              <Button
                size="default"
                variant="outline"
                type="button"
                aria-label={t('observability.fetchTrainingAria')}
                loading={training.isFetching || training.isPending}
                disabled={!jobDraft.trim()}
                onClick={handleTrainingFetch}
                className="shrink-0 text-xs tabular-nums"
              >
                {training.isFetching || training.isPending ? t('observability.fetching') : t('observability.fetch')}
              </Button>
            </div>
          </div>
          <div className="mt-3">{renderTrainingBody()}</div>
        </BlueprintGridCell>
      </BlueprintGrid>
    </>
  )
}
