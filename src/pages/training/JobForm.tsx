import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLocale } from '@/stores/locale'
import { shortId } from '@/lib/unwrap'
import { formatApiError } from '@/lib/api'
import { formatCount, formatPrice } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Search } from 'lucide-react'
import { CopyableId } from '@/components/CopyableId'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { StepShell } from '@/components/StepShell'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { TRAINING_POLL_MS } from '@/lib/constants'
import { useTranslation } from 'react-i18next'
import { METHOD_ORDER, isLargeTrainableBase, quantizationConflict, type QuantizationConflict } from './constants'
import type { useJobForm } from './useJobForm'
import type { useJobActions, JobSubmitPayload } from './useJobActions'
import { JobErrorHint } from './JobErrorHint'
import { JobFormAdvanced } from './JobFormAdvanced'
import { ProjectSelect } from '@/components/ProjectSelect'

function formatWallMinutes(seconds: number): number {
  return Math.max(1, Math.round(seconds / 60))
}

const QUANT_CONFLICT_HINT: Record<QuantizationConflict, string> = {
  'fp8-qlora': 'training.form.fp8QLoRAHint',
  prequantized: 'training.form.prequantizedHint',
  'large-16bit': 'training.form.largeBase16BitHint',
}

type JobFormProps = {
  form: ReturnType<typeof useJobForm>
  actions: ReturnType<typeof useJobActions>
  stateCounts: Record<string, number>
  filterState: string
  setFilterState: (v: string) => void
}

export function JobForm({ form, actions, stateCounts, filterState, setFilterState }: JobFormProps) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const {
    baseModelId,
    setBaseModelId,
    baseVersionId,
    setBaseVersionId,
    datasetId,
    setDatasetId,
    method,
    setMethod,
    datasetSearch,
    setDatasetSearch,
    projectId,
    setProjectId,
    datasets,
    modelsQ,
    versionsQ,
    estimateQ,
    quoteQ,
    datasetOptions,
    modelOptions,
    versionOptions,
    selectedVersion,
    availableVersionCount,
    filteredDatasets,
  } = form
  const { submit, submitErr, submitIsQuotaError, submitIsUpstreamUnreachable } = actions

  const step1Done = !!baseModelId && !!baseVersionId
  const step2Done = !!datasetId
  const [chosenStep, setStep] = useState<number | null>(null)
  const step = chosenStep ?? (!step1Done ? 1 : !step2Done ? 2 : 3)

  const retreatStep = (m: string, v: string, d: string) => {
    const reach2 = !!(m && v) || !!d
    const reach3 = !!d || submit.isSuccess
    setStep(Math.min(step, reach3 ? 3 : reach2 ? 2 : 1))
  }
  const handleModelChange = (id: string) => {
    setBaseModelId(id)
    setBaseVersionId('')
    retreatStep(id, '', datasetId)
  }
  const handleVersionPick = (id: string) => {
    setBaseVersionId(id)
    if (id) setStep(2)
    else retreatStep(baseModelId, '', datasetId)
  }
  const handleVersionEdit = (v: string) => {
    setBaseVersionId(v)
    retreatStep(baseModelId, v, datasetId)
  }
  const handleDatasetPick = (id: string) => {
    setDatasetId(id)
    if (id) setStep(3)
    else retreatStep(baseModelId, baseVersionId, '')
  }
  const handleDatasetEdit = (v: string) => {
    setDatasetId(v)
    retreatStep(baseModelId, baseVersionId, v)
  }

  const selectedModel = baseModelId
    ? modelOptions.find((m) => String((m as unknown as Record<string, unknown>).id ?? '') === baseModelId)
    : undefined
  const modelName = selectedModel ? String((selectedModel as unknown as Record<string, unknown>).name ?? '') : ''
  const step1Summary = baseModelId ? `${modelName || shortId(baseModelId)}${baseVersionId ? ` · ${shortId(baseVersionId)}` : ''}` : undefined
  const selectedDataset = datasetId
    ? datasetOptions.find((d) => String((d as unknown as Record<string, unknown>).id ?? '') === datasetId)
    : undefined
  const datasetName = selectedDataset ? String((selectedDataset as unknown as Record<string, unknown>).name ?? '') : ''
  const step2Summary = datasetId ? datasetName || shortId(datasetId) : undefined
  const step3Summary = method

  const quantConflict = quantizationConflict(selectedVersion, method)

  const quote = quoteQ.isError ? undefined : quoteQ.data
  const canSubmit = !!baseModelId && !!baseVersionId && !!datasetId && !submit.isPending && !quantConflict && !!quote

  const [confirmSnapshot, setConfirmSnapshot] = useState<JobSubmitPayload | null>(null)

  const handleSubmit = () => {
    if (!canSubmit || !quote) return
    setConfirmSnapshot({ baseModelId, baseVersionId, datasetId, method, projectId })
  }

  const handleConfirmSubmit = () => {
    const snap = confirmSnapshot
    setConfirmSnapshot(null)
    if (!snap || !canSubmit) return
    if (
      snap.baseModelId !== baseModelId ||
      snap.baseVersionId !== baseVersionId ||
      snap.datasetId !== datasetId ||
      snap.method !== method ||
      snap.projectId !== projectId
    ) {
      return
    }
    submit.mutate(snap)
  }

  const handleCardKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) {
      e.preventDefault()
      handleSubmit()
    }
  }

  return (
    <BlueprintGrid cols={1} className="gap-px bg-enterprise-border border-0">
      <BlueprintGridCell className="bg-enterprise-surface p-4">
        <div className="space-y-4" onKeyDown={handleCardKeyDown}>
          <div>
            <h2 className="text-sm font-semibold text-enterprise-text">{t('training.submit.title')}</h2>
            <p className="mt-1 text-xs leading-4 text-enterprise-muted">{t('training.submit.desc', { ms: TRAINING_POLL_MS })}</p>
          </div>

          <div className="space-y-3">
            <StepShell
              n={1}
              title={t('training.form.baseModel')}
              desc={t('training.form.stepModelDesc')}
              current={step === 1}
              done={step1Done}
              unlocked
              summary={step1Summary}
              lockedHint={t('training.form.locked')}
              onOpen={() => setStep(1)}
              idPrefix="training-step"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  {baseModelId ? <span className="font-mono text-xs text-enterprise-muted hidden md:inline">{t('training.selectedWithVersions', { id: shortId(baseModelId), count: formatCount(versionOptions.length, locale) })}</span> : null}
                  <span className="ml-auto font-mono text-xs text-enterprise-subtle">{modelsQ.isLoading ? t('training.loading') : t('training.modelsAndVersions', { count: modelOptions.length })}</span>
                </div>
                <div className="grid gap-3 md:grid-cols-[280px_1fr]">
                  <div className="space-y-1.5">
                    <Label htmlFor="training-model-select" className="block">{t('training.modelLabel')}</Label>
                    <Select
                      id="training-model-select"
                      value={baseModelId}
                      onChange={(e) => handleModelChange(e.target.value)}
                      aria-label={t('training.aria.selectBaseModel')}
                      className="h-9 rounded-none border-enterprise-border bg-enterprise-surface font-mono text-xs text-enterprise-text focus-visible:ring-enterprise-indigo"
                    >
                      <option value="">{modelsQ.isLoading ? t('training.loading') : t('training.selectModelPlaceholder')}</option>
                      {modelOptions.map((m) => {
                        const id = String((m as unknown as Record<string, unknown>).id ?? '')
                        const name = String((m as unknown as Record<string, unknown>).name ?? id)
                        return (
                          <option key={id || name} value={id}>
                            {name} · {shortId(id)}
                          </option>
                        )
                      })}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium tracking-tight text-enterprise-muted">{t('training.form.baseVersion')}</span>
                    {!baseModelId ? (
                      <div className="flex min-h-9 items-center rounded-none border border-enterprise-border bg-enterprise-raised px-3 py-2 text-xs text-enterprise-muted">{t('training.selectModelFirst')}</div>
                    ) : versionsQ.isLoading ? (
                      <div className="flex min-h-9 items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface px-3 py-2">
                        <span className="h-3 w-3 animate-spin rounded-full border-2 border-enterprise-muted border-t-transparent motion-reduce:animate-none" aria-hidden="true" />
                        <span className="text-xs text-enterprise-muted">{t('training.loadingVersions')}</span>
                      </div>
                    ) : versionOptions.length === 0 ? (
                      <div className="flex min-h-9 items-center rounded-none border border-dashed border-enterprise-border bg-enterprise-bg px-3 py-2 text-xs text-enterprise-muted">
                        {availableVersionCount > 0 ? t('training.form.noEligibleBase') : t('training.form.noAvailableVersion')}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('training.aria.selectBaseVersion')}>
                        {versionOptions.map((v) => {
                          const id = String((v as unknown as Record<string, unknown>).id ?? '')
                          const isSelected = baseVersionId === id
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => handleVersionPick(id)}
                              aria-pressed={isSelected}
                              className={`inline-flex min-h-7 items-center gap-1.5 rounded-control border px-3 py-1 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${isSelected ? 'border-enterprise-indigo bg-enterprise-indigo text-enterprise-on-accent hover:bg-enterprise-strong' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
                              title={id}
                            >
                              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${isSelected ? 'bg-white' : 'bg-enterprise-indigo'}`} aria-hidden="true" />
                              {shortId(id)}
                              <span className={`ml-1 rounded-full px-1.5 py-0 text-xs leading-none ${isSelected ? 'bg-white/20 text-white' : 'bg-enterprise-raised text-enterprise-muted border border-enterprise-border'}`}>{t('training.available')}</span>
                            </button>
                          )
                        })}
                      </div>
                    )}
                    {baseModelId && versionOptions.length > 0 ? (
                      <span className="block font-mono text-xs leading-none text-enterprise-muted">{baseVersionId ? t('training.selectedVersion', { id: shortId(baseVersionId) }) : t('training.selectAvailableVersion')}</span>
                    ) : null}
                  </div>
                </div>
                {!modelsQ.isLoading && modelOptions.length === 0 ? (
                  <p className="text-xs text-enterprise-muted">
                    <Link
                      to="/models"
                      className="font-medium text-enterprise-indigo underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                    >
                      {t('training.form.noBaseCuratedLink')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                    </Link>
                  </p>
                ) : null}
              </div>
            </StepShell>

            <StepShell
              n={2}
              title={t('training.form.dataset')}
              desc={t('training.form.stepDatasetDesc')}
              current={step === 2}
              done={step2Done}
              unlocked={step1Done}
              summary={step2Summary}
              lockedHint={t('training.form.locked')}
              onOpen={() => setStep(2)}
              idPrefix="training-step"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {datasetId ? <span className="font-mono text-xs text-enterprise-muted hidden md:inline">{t('training.selectedDataset', { id: shortId(datasetId) })}</span> : null}
                  <span className="ml-auto font-mono text-xs text-enterprise-subtle">{datasets.isLoading ? t('training.loading') : t('training.datasetsCount', { count: formatCount(datasetOptions.length, locale) })}</span>
                </div>
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input
                        value={datasetSearch}
                        onChange={(e) => setDatasetSearch(e.target.value)}
                        placeholder={t('training.searchDatasetPlaceholder')}
                        aria-label={t('training.aria.searchDatasets')}
                        className="h-8 rounded-none border-enterprise-border bg-enterprise-bg pl-8 text-xs focus-visible:ring-enterprise-indigo"
                      />
                      <Search aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-enterprise-subtle" />
                    </div>
                    {datasetSearch ? (
                      <button
                        type="button"
                        onClick={() => setDatasetSearch('')}
                        className="inline-flex h-8 shrink-0 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                      >
                        {t('training.clear')}
                      </button>
                    ) : null}
                  </div>
                  {datasets.isLoading ? (
                    <div className="grid gap-2 md:grid-cols-2">
                      {[0, 1, 2, 3].map((i) => (
                        <div key={i} className="h-[56px] animate-pulse rounded-none border border-enterprise-border bg-enterprise-surface motion-reduce:animate-none" />
                      ))}
                    </div>
                  ) : datasets.isError ? (
                    <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-3 text-xs text-enterprise-muted">
                      {t('training.loadFailed')} {formatApiError(datasets.error, t('common.failed'))}
                      <Button type="button" variant="secondary" size="sm" onClick={() => datasets.refetch()} className="ml-2 h-6 min-h-6 px-2.5 text-xs">{t('common.retry')}</Button>
                    </div>
                  ) : filteredDatasets.length === 0 ? (
                    <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-4 text-center">
                      <p className="text-xs text-enterprise-muted">{datasetOptions.length === 0 ? t('training.noDatasetCreate') : t('training.noMatchSearch', { q: datasetSearch })}</p>
                      {datasetOptions.length === 0 ? (
                        <p className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
                          <a href="/samples/first-finetune.jsonl" download className="text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
                            {t('dashboard.firstTrain.sampleDownload')}
                          </a>
                          <Link to="/datasets" className="text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
                            {t('dashboard.firstTrain.uploadData')}
                          </Link>
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <div className="grid max-h-[220px] gap-2 overflow-auto pr-1 md:grid-cols-2" role="group" aria-label={t('training.aria.selectDataset')}>
                      {filteredDatasets.map((d) => {
                        const r = d as unknown as Record<string, unknown>
                        const id = String(r.id ?? '')
                        const name = String(r.name ?? id)
                        const fmt = String(r.format ?? '—')
                        const rowCount = r.rowCount != null ? String(r.rowCount) : '—'
                        const selected = datasetId === id
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => handleDatasetPick(id)}
                            aria-pressed={selected}
                            className={`group flex w-full items-center justify-between gap-3 rounded-none border p-3 text-left motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${selected ? 'border-enterprise-indigo bg-enterprise-indigo/10' : 'border-enterprise-border bg-enterprise-bg hover:bg-enterprise-raised hover:border-enterprise-border-strong'}`}
                          >
                            <span className="min-w-0 flex-1">
                              <span className={`block truncate text-xs font-medium ${selected ? 'text-enterprise-text' : 'text-enterprise-text group-hover:text-enterprise-text'}`}>{name}</span>
                              <span className="mt-0.5 block truncate font-mono text-xs text-enterprise-muted">{shortId(id)} · {fmt}{r.rowCount != null ? ` · ${t('training.rows', { count: formatCount(Number(rowCount), locale) })}` : ''}</span>
                            </span>
                            <span className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-xs ${selected ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-dim bg-enterprise-surface'}`} aria-hidden="true">
                              {selected ? '✓' : ''}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                  {datasetId ? (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-enterprise-muted">
                      <span>{t('training.selected')}</span>
                      <CopyableId id={datasetId} />
                      <Button type="button" variant="secondary" size="sm" onClick={() => handleDatasetPick('')} className="ml-1 h-6 min-h-6 px-2.5 text-xs text-enterprise-muted">{t('training.clearSelection')}</Button>
                    </div>
                  ) : (
                    <span className="block text-xs leading-none text-enterprise-muted">{t('training.form.datasetHint')}</span>
                  )}
                </div>
              </div>
            </StepShell>

            <StepShell
              n={3}
              title={t('training.form.methodAndSubmit')}
              desc={t('training.form.stepMethodDesc')}
              current={step === 3}
              done={submit.isSuccess}
              unlocked={step2Done}
              summary={step3Summary}
              lockedHint={t('training.form.locked')}
              onOpen={() => setStep(3)}
              idPrefix="training-step"
            >
              <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_340px]">
                <div className="min-w-0 space-y-3">
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium tracking-tight text-enterprise-muted">{t('training.methodLabel')}</span>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('training.aria.trainingMethod')}>
                    {METHOD_ORDER.map((m) => {
                      const isSelected = method === m
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMethod(m)}
                          aria-pressed={isSelected}
                          className={`inline-flex min-h-7 items-center gap-1.5 rounded-control border px-3 py-1 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${isSelected ? 'border-enterprise-indigo bg-enterprise-indigo text-enterprise-on-accent hover:bg-enterprise-strong' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
                          title={t(`training.methods.${m}`, { defaultValue: m })}
                        >
                          {m}
                          <span className={`hidden text-xs leading-none md:inline ${isSelected ? 'text-white/70' : 'text-enterprise-subtle'}`}>{t(`training.methods.${m}`, { defaultValue: '' })}</span>
                          {m === 'lora' && isLargeTrainableBase(selectedVersion) ? (
                            <span className={`ml-1 rounded-full px-1.5 py-0 text-xs leading-none ${isSelected ? 'bg-white/20 text-white' : 'bg-enterprise-raised text-enterprise-muted border border-enterprise-border'}`}>{t('training.quote.recommended')}</span>
                          ) : null}
                        </button>
                      )
                    })}
                  </div>
                  {isLargeTrainableBase(selectedVersion) ? (
                    <p className="text-xs leading-4 text-enterprise-muted">{t('training.quote.recommendedReason')}</p>
                  ) : null}
                  {quantConflict ? (
                    <p className="text-xs leading-4 text-enterprise-danger">{t(QUANT_CONFLICT_HINT[quantConflict])}</p>
                  ) : (
                    <details className="group">
                      <summary className="cursor-pointer list-none text-xs text-enterprise-subtle underline decoration-enterprise-dim underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo [&::-webkit-details-marker]:hidden">
                        {t('training.form.selectMethod')} · {t('training.quote.quantizationRules')}
                      </summary>
                      <p className="mt-1 text-xs leading-4 text-enterprise-subtle">{t('training.form.quantizationHint')}</p>
                    </details>
                  )}
                </div>

                <ProjectSelect id="job-project" value={projectId} onChange={setProjectId} />
                </div>

                <div className="training-quote space-y-3 md:sticky md:top-4">
                <div className="space-y-2">
                  <p className="text-sm font-semibold tracking-tight text-enterprise-text">{t('training.quote.summaryTitle')}</p>
                  <div className="divide-y divide-enterprise-border-subtle bg-enterprise-surface">
                    <div className="flex items-center justify-between gap-3 px-3 py-2">
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-medium text-enterprise-text">{datasetName || shortId(datasetId)}</span>
                        <span className="mt-0.5 block truncate font-mono text-xs text-enterprise-muted">
                          {selectedDataset ? `${String(selectedDataset.format ?? '—')}${selectedDataset.rowCount != null ? ` · ${t('training.rows', { count: formatCount(Number(selectedDataset.rowCount), locale) })}` : ''}` : shortId(datasetId)}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-full border border-enterprise-border bg-enterprise-bg px-2 py-0.5 text-xs text-enterprise-muted">{t('training.quote.tagTrain')}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 px-3 py-2">
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-medium text-enterprise-text">{t('training.quote.holdoutTitle')}</span>
                        <span className="mt-0.5 block text-xs leading-4 text-enterprise-muted">{t('training.quote.holdoutHint')}</span>
                      </span>
                      <span className="shrink-0 rounded-full border border-enterprise-border bg-enterprise-bg px-2 py-0.5 text-xs text-enterprise-muted">{t('training.quote.tagHoldout')}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 px-3 py-2">
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-medium text-enterprise-text">{modelName || shortId(baseModelId)}{baseVersionId ? ` · ${shortId(baseVersionId)}` : ''}</span>
                        <span className="mt-0.5 block truncate font-mono text-xs text-enterprise-muted">{method}</span>
                      </span>
                      <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs ${quantConflict ? 'border-enterprise-danger text-enterprise-danger' : 'border-enterprise-border bg-enterprise-bg text-enterprise-muted'}`}>{quantConflict ? t('training.quote.configBlocked') : t('training.quote.configOk')}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 border border-enterprise-indigo bg-enterprise-bg p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="text-enterprise-muted">{t('training.price.label')}</span>
                    <span className="font-mono text-xl font-semibold tabular-nums text-enterprise-text" aria-live="polite" aria-busy={quoteQ.isLoading}>
                      {quoteQ.isLoading
                        ? t('training.price.loading')
                        : quote
                          ? t('training.price.value', { price: formatPrice(quote.priceCents / 100, { locale }) })
                          : t('training.price.unavailable')}
                    </span>
                  </div>
                  {quoteQ.isError ? (
                    <div className="space-y-1.5">
                      <p className="text-xs leading-4 text-enterprise-danger">
                        {t('training.price.failed')}：{formatApiError(quoteQ.error, t('training.price.unavailable'))}
                      </p>
                      {estimateQ.data ? (
                        <p className="text-xs leading-4 text-enterprise-muted">
                          {t('training.price.estimateFallback', { price: formatPrice(estimateQ.data.priceCents / 100, { locale }) })}{' '}
                          {t(estimateQ.data.confidence === 'empirical' ? 'training.price.empirical' : 'training.price.heuristic')}
                        </p>
                      ) : null}
                      <Button type="button" variant="secondary" size="sm" onClick={() => void quoteQ.refetch()} className="h-7 min-h-7 px-2.5 text-xs">{t('training.quote.retry')}</Button>
                    </div>
                  ) : quote ? (
                    <div className="space-y-1 text-xs leading-4 text-enterprise-muted">
                      <p>{t(quote.chargedOn === 'reserved_window' ? 'training.quote.chargedOnReserved' : 'training.quote.chargedOnCompletion')}</p>
                      <p>{t('training.quote.expectedWall', { minutes: formatWallMinutes(quote.expectedWallSeconds) })}</p>
                      <p>{t(quote.tokensMethod === 'sampled' ? 'training.quote.tokensSampled' : 'training.quote.tokensHeuristic', { tokens: formatCount(quote.datasetTokens, locale), epochs: quote.epochs })}</p>
                      <p>{t('training.quote.onlyTraining')}</p>
                    </div>
                  ) : quoteQ.isLoading ? null : (
                    <p className="text-xs leading-4 text-enterprise-muted">{t('training.quote.requiredHint')}</p>
                  )}
                </div>
                <div className="space-y-1.5 pt-1">
                  <Button
                    onClick={handleSubmit}
                    loading={submit.isPending}
                    disabled={!canSubmit}
                    className="w-full rounded-control focus-visible:ring-enterprise-indigo focus-visible:ring-offset-enterprise-bg"
                  >
                    {t('training.submit.button')} <span aria-hidden="true" className="ml-1">→</span>
                  </Button>
                  <p className="text-center text-xs leading-4 text-enterprise-subtle">{t('training.form.quickSubmit')}</p>
                </div>

                {submitErr && <JobErrorHint err={submitErr} isQuotaError={submitIsQuotaError} isUpstreamUnreachable={submitIsUpstreamUnreachable} baseModelId={baseModelId} />}
                {!submitErr && (
                  <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg px-3 py-2 text-xs leading-relaxed text-enterprise-muted">{t('training.jobStatusDesc', { ms: TRAINING_POLL_MS })}</div>
                )}
                </div>
              </div>
            </StepShell>
          </div>

          <JobFormAdvanced
            form={form}
            stateCounts={stateCounts}
            filterState={filterState}
            setFilterState={setFilterState}
            onModelChange={handleModelChange}
            onVersionEdit={handleVersionEdit}
            onDatasetEdit={handleDatasetEdit}
          />

          <ConfirmDialog
            open={confirmSnapshot !== null}
            onOpenChange={(open) => { if (!open) setConfirmSnapshot(null) }}
            title={t('training.confirm.title')}
            description={
              quote
                ? [
                    t('training.confirm.quoteDesc', {
                      price: formatPrice(quote.priceCents / 100, { locale }),
                      method,
                      dataset: datasetName || shortId(datasetId),
                    }),
                    t('training.quote.expectedWall', { minutes: formatWallMinutes(quote.expectedWallSeconds) }),
                    t(quote.chargedOn === 'reserved_window' ? 'training.quote.chargedOnReserved' : 'training.quote.chargedOnCompletion'),
                  ].join('\n')
                : t('training.quote.requiredHint')
            }
            confirmText={t('training.submit.button')}
            cancelText={t('common.cancel')}
            variant="default"
            loading={submit.isPending}
            onConfirm={handleConfirmSubmit}
            onCancel={() => setConfirmSnapshot(null)}
          />
        </div>
      </BlueprintGridCell>
    </BlueprintGrid>
  )
}
