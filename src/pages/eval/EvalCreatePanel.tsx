import { StepShell } from '@/components/StepShell'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { Button } from '@/components/ui/button'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { AlertCircle, Search } from 'lucide-react'
import { ListError } from '@/components/ui/list-row'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { explainQuoteError } from '@/lib/error-taxonomy'
import { shortId } from '@/lib/unwrap'
import { formatCount, formatPrice } from '@/lib/format'
import { EVAL_POLL_MS } from '@/lib/constants'
import { EVAL_MAX_EXAMPLES } from './useEvalCreate'
import { ProjectSelect } from '@/components/ProjectSelect'
import type { EvalCreate } from './useEvalCreate'
import type { EvalRun, ModelVersion } from '@/types/api'

const SCORER_TYPES: Array<EvalRun['scorer']['type']> = ['exact_match', 'contains', 'judge']

function versionChips(options: ModelVersion[], selectedId: string, disabledId: string, onPick: (id: string) => void, ariaLabel: string): React.ReactNode {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={ariaLabel}>
      {options.map((v) => {
        const id = String((v as unknown as Record<string, unknown>).id ?? '')
        const isSelected = selectedId === id
        const isDisabled = id === disabledId
        return (
          <button
            key={id}
            type="button"
            onClick={() => onPick(id)}
            aria-pressed={isSelected}
            disabled={isDisabled}
            title={isDisabled ? undefined : id}
            className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg disabled:cursor-not-allowed disabled:opacity-40 ${isSelected ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:opacity-90' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
          >
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${isSelected ? 'bg-white' : 'bg-enterprise-indigo'}`} aria-hidden="true" />
            {shortId(id)}
            <span className={`ml-1 rounded-full px-1.5 py-0 text-xs leading-none ${isSelected ? 'bg-white/20 text-white' : 'bg-enterprise-raised text-enterprise-muted border border-enterprise-border'}`}>v{String((v as unknown as Record<string, unknown>).versionNumber ?? '?')}</span>
          </button>
        )
      })}
    </div>
  )
}

export function EvalCreatePanel({ ec }: { ec: EvalCreate }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const {
    mode, switchMode,
    candidateModelId, setCandidateModelId,
    candidateVersionId, setCandidateVersionId,
    baseModelId, setBaseModelId,
    baseVersionId, setBaseVersionId,
    datasetId,
    scorerType, setScorerType,
    caseSensitive, setCaseSensitive,
    trimWhitespace, setTrimWhitespace,
    judgeModelId, setJudgeModelId,
    judgeVersionId, setJudgeVersionId,
    rubric, setRubric,
    limit, setLimit,
    pricingTierId, setPricingTierId,
    tiersQ, modeTiers, selectedTier, tierTooFewText, quoteQ,
    datasetSearch, setDatasetSearch,
    projectId, setProjectId,
    err,
    formOpen,
    step, setStep,
    datasetsQ, modelsQ, candidateVersionsQ, baseVersionsQ, judgeVersionsQ,
    submit,
    modelOptions, jsonlDatasets,
    candidateVersionOptions, baseVersionOptions, judgeVersionOptions,
    filteredDatasets, sameVersion, limitInvalid, canSubmit, submitBlockReason,
    canShowStep2, canShowStep3, canShowStep4,
    candidateSummary, baseSummary, datasetSummary,
    pickCandidateVersion, pickBaseVersion, pickDataset,
    handleCardKeyDown,
  } = ec
  const fee = !pricingTierId ? t('eval.submit.pricingMeasuredHint')
    : quoteQ.isFetching ? t('eval.submit.quoteLoading')
    : quoteQ.isError ? t('eval.submit.quoteFailed')
    : !quoteQ.data ? t('eval.submit.quoteRequiredHint')
    : `${formatPrice(quoteQ.data.priceCents / 100, { locale })} · ${t(quoteQ.data.chargedOn === 'reserved_window' ? 'eval.detail.quoteChargedOnReserved' : 'eval.detail.quoteChargedOnCompletion')}`
  const confirmText = [candidateSummary, mode === 'paired' ? baseSummary : null, datasetSummary, t('studio.scope', { legs: mode === 'paired' ? 2 : 1, samples: quoteQ.data?.samples ?? (limit || EVAL_MAX_EXAMPLES) }), ec.overlapState === 'overlap' ? t('studio.overlap') : ec.overlapState === 'unknown' ? t('studio.unverified') : t('studio.independent'), fee].filter(Boolean).join(' · ')

  return formOpen ? (
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border border-0" id="eval-form-panel">
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-4" onKeyDown={handleCardKeyDown}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-enterprise-text">{t('eval.submit.title')}</h2>
                  <p className="mt-1 text-xs leading-4 text-enterprise-muted">{t('eval.submit.desc', { s: EVAL_POLL_MS / 1000 })}</p>
                </div>
                <div className="inline-flex rounded-control border border-enterprise-border bg-enterprise-bg p-0.5 text-xs" role="group" aria-label={t('eval.submit.modeLabel')}>
                  <button
                    type="button"
                    onClick={() => switchMode('paired')}
                    aria-pressed={mode === 'paired'}
                    className={`rounded-control px-2.5 py-1 font-medium transition-colors motion-reduce:transition-none ${mode === 'paired' ? 'bg-enterprise-indigo text-white' : 'text-enterprise-muted hover:text-enterprise-text'}`}
                  >
                    {t('eval.submit.modePaired')}
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('single')}
                    aria-pressed={mode === 'single'}
                    className={`rounded-control px-2.5 py-1 font-medium transition-colors motion-reduce:transition-none ${mode === 'single' ? 'bg-enterprise-indigo text-white' : 'text-enterprise-muted hover:text-enterprise-text'}`}
                  >
                    {t('eval.submit.modeSingle')}
                  </button>
                </div>
              </div>

              <StepShell
                n={1}
                title={t('eval.submit.candidate')}
                desc={t('eval.submit.step1Desc')}
                current={step === 1}
                done={!!candidateVersionId}
                unlocked
                summary={candidateSummary}
                lockedHint={t('eval.submit.locked')}
                onOpen={() => setStep(1)}
                idPrefix="eval-step"
              >
                <div className="grid gap-3 md:grid-cols-[280px_1fr]">
                  <div className="space-y-1.5">
                    <Label htmlFor="eval-candidate-model" className="block">{t('eval.modelLabel')}</Label>
                    <Select
                      id="eval-candidate-model"
                      value={candidateModelId}
                      onChange={(e) => {
                        setCandidateModelId(e.target.value)
                        setCandidateVersionId('')
                      }}
                      aria-label={t('eval.aria.selectCandidateModel')}
                      className="h-9 rounded-none border-enterprise-border bg-enterprise-surface font-mono text-xs text-enterprise-text focus-visible:ring-enterprise-indigo"
                    >
                      <option value="">{modelsQ.isLoading ? t('common.loading') : t('eval.submit.selectModel')}</option>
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
                    <span className="block text-xs font-medium tracking-tight text-enterprise-muted">{t('eval.submit.candidateVersion')}</span>
                    {!candidateModelId ? (
                      <div className="flex min-h-9 items-center rounded-none border border-enterprise-border bg-enterprise-raised px-3 py-2 text-xs text-enterprise-muted">{t('eval.submit.selectModelFirst')}</div>
                    ) : candidateVersionsQ.isLoading ? (
                      <div className="flex min-h-9 items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface px-3 py-2">
                        <span className="h-3 w-3 animate-spin rounded-full border-2 border-enterprise-muted border-t-transparent motion-reduce:animate-none" aria-hidden="true" />
                        <span className="text-xs text-enterprise-muted">{t('eval.loadingVersions')}</span>
                      </div>
                    ) : candidateVersionOptions.length === 0 ? (
                      <div className="flex min-h-9 items-center rounded-none border border-dashed border-enterprise-border bg-enterprise-bg px-3 py-2 text-xs text-enterprise-muted">{t('eval.submit.noAvailableVersion')}</div>
                    ) : (
                      versionChips(candidateVersionOptions, candidateVersionId, baseVersionId, pickCandidateVersion, t('eval.aria.selectCandidateVersion'))
                    )}
                  </div>
                </div>
              </StepShell>

              {mode === 'paired' ? (
              <StepShell
                n={2}
                title={t('eval.submit.base')}
                desc={t('eval.submit.step2Desc')}
                current={step === 2}
                done={!!baseVersionId}
                unlocked={canShowStep2}
                summary={baseSummary}
                lockedHint={t('eval.submit.locked')}
                onOpen={() => setStep(2)}
                idPrefix="eval-step"
              >
                <div className="grid gap-3 md:grid-cols-[280px_1fr]">
                  <div className="space-y-1.5">
                    <Label htmlFor="eval-base-model" className="block">{t('eval.modelLabel')}</Label>
                    <Select
                      id="eval-base-model"
                      value={baseModelId}
                      onChange={(e) => {
                        setBaseModelId(e.target.value)
                        setBaseVersionId('')
                      }}
                      aria-label={t('eval.aria.selectBaseModel')}
                      className="h-9 rounded-none border-enterprise-border bg-enterprise-surface font-mono text-xs text-enterprise-text focus-visible:ring-enterprise-indigo"
                    >
                      <option value="">{modelsQ.isLoading ? t('common.loading') : t('eval.submit.selectModel')}</option>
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
                    <span className="block text-xs font-medium tracking-tight text-enterprise-muted">{t('eval.submit.baseVersion')}</span>
                    {!baseModelId ? (
                      <div className="flex min-h-9 items-center rounded-none border border-enterprise-border bg-enterprise-raised px-3 py-2 text-xs text-enterprise-muted">{t('eval.submit.selectModelFirst')}</div>
                    ) : baseVersionsQ.isLoading ? (
                      <div className="flex min-h-9 items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface px-3 py-2">
                        <span className="h-3 w-3 animate-spin rounded-full border-2 border-enterprise-muted border-t-transparent motion-reduce:animate-none" aria-hidden="true" />
                        <span className="text-xs text-enterprise-muted">{t('eval.loadingVersions')}</span>
                      </div>
                    ) : baseVersionOptions.length === 0 ? (
                      <div className="flex min-h-9 items-center rounded-none border border-dashed border-enterprise-border bg-enterprise-bg px-3 py-2 text-xs text-enterprise-muted">{t('eval.submit.noAvailableVersion')}</div>
                    ) : (
                      versionChips(baseVersionOptions, baseVersionId, candidateVersionId, pickBaseVersion, t('eval.aria.selectBaseVersion'))
                    )}
                    {sameVersion ? (
                      <span className="block text-xs leading-4 text-enterprise-danger" role="alert">{t('eval.submit.sameVersionHint')}</span>
                    ) : (
                      <span className="block text-xs leading-none text-enterprise-subtle">{t('eval.submit.mustDifferHint')}</span>
                    )}
                  </div>
                </div>
              </StepShell>

              ) : null}

              <StepShell
                n={mode === 'single' ? 2 : 3}
                title={t('eval.submit.dataset')}
                desc={t('eval.submit.step3Desc')}
                current={step === 3}
                done={!!datasetId}
                unlocked={canShowStep3}
                summary={datasetSummary}
                lockedHint={t('eval.submit.locked')}
                onOpen={() => setStep(3)}
                idPrefix="eval-step"
              >
                <div className="space-y-2">
                  <div className="flex justify-end">
                    <span className="font-mono text-xs text-enterprise-subtle">{datasetsQ.isLoading ? t('common.loading') : t('eval.datasetsCount', { count: formatCount(jsonlDatasets.length, locale) })}</span>
                  </div>
                  <div className="relative">
                    <Input
                      value={datasetSearch}
                      onChange={(e) => setDatasetSearch(e.target.value)}
                      placeholder={t('eval.searchDatasetPlaceholder')}
                      aria-label={t('eval.aria.searchDatasets')}
                      className="h-8 rounded-none border-enterprise-border bg-enterprise-bg pl-8 text-xs focus-visible:ring-enterprise-indigo"
                    />
                    <Search aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-enterprise-subtle" />
                  </div>
                  {datasetsQ.isError ? (
                    <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-3 text-xs text-enterprise-muted">
                      {t('eval.loadFailed')} {explainQuoteError(datasetsQ.error, 'eval', t, 'eval.submit.loadFailedGeneric')}
                      <Button type="button" variant="secondary" size="sm" onClick={() => datasetsQ.refetch()} className="ml-2 h-6 min-h-6 px-2.5 text-xs">{t('common.retry')}</Button>
                    </div>
                  ) : filteredDatasets.length === 0 ? (
                    <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-4 text-center">
                      <p className="text-xs text-enterprise-muted">{jsonlDatasets.length === 0 ? t('eval.noJsonlDataset') : t('eval.noMatchSearch', { q: datasetSearch })}</p>
                      {jsonlDatasets.length === 0 ? (
                        <>
                          <p className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
                            <a href="/samples/first-eval.jsonl" download className="text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
                              {t('eval.sample.download')}
                            </a>
                            <a href="/datasets" className="text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
                              {t('dashboard.firstTrain.uploadData')}
                            </a>
                          </p>
                          <p className="mt-1.5 text-xs leading-5 text-enterprise-dim">{t('eval.sample.note')}</p>
                        </>
                      ) : null}
                    </div>
                  ) : (
                    <div className="grid max-h-[200px] gap-2 overflow-auto pr-1 md:grid-cols-2" role="group" aria-label={t('eval.aria.selectDataset')}>
                      {filteredDatasets.map((d) => {
                        const r = d as unknown as Record<string, unknown>
                        const id = String(r.id ?? '')
                        const name = String(r.name ?? id)
                        const selected = datasetId === id
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => pickDataset(id)}
                            aria-pressed={selected}
                            className={`flex w-full items-center justify-between gap-3 rounded-none border p-3 text-left motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${selected ? 'border-enterprise-indigo bg-enterprise-raised' : 'border-enterprise-border bg-enterprise-bg hover:bg-enterprise-raised hover:border-enterprise-border-strong'}`}
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-medium text-enterprise-text">{name}</span>
                              {ec.used.has(id) && <strong className="block text-xs text-enterprise-danger">{t('studio.used')}</strong>}
                              <span className="mt-0.5 block truncate font-mono text-xs text-enterprise-muted">{shortId(id)} · jsonl · {t('eval.rows', { count: formatCount(Number(r.rowCount ?? 0), locale) })}</span>
                            </span>
                            <span className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-xs ${selected ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-dim bg-enterprise-surface'}`} aria-hidden="true">
                              {selected ? '✓' : ''}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                  <span className="block text-xs leading-none text-enterprise-muted">{t('eval.submit.datasetHint', { max: EVAL_MAX_EXAMPLES })}</span>
                  <div className="space-y-1.5 md:w-[150px]">
                    <Label htmlFor="eval-limit">{t('eval.submit.limit')}</Label>
                    <Input
                      id="eval-limit"
                      type="number"
                      min={1}
                      max={EVAL_MAX_EXAMPLES}
                      value={limit}
                      onChange={(e) => setLimit(e.target.value)}
                      placeholder={String(EVAL_MAX_EXAMPLES)}
                      aria-invalid={limitInvalid}
                      aria-describedby={limitInvalid ? 'eval-limit-err' : 'eval-limit-help'}
                      className={`h-8 font-mono text-xs focus-visible:ring-enterprise-indigo ${limitInvalid ? 'border-enterprise-danger' : 'border-enterprise-border'}`}
                    />
                    {limitInvalid ? (
                      <p id="eval-limit-err" role="alert" className="inline-flex items-center gap-1 text-xs text-enterprise-danger">
                        <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {t('eval.submit.limitInvalid', { max: EVAL_MAX_EXAMPLES })}
                      </p>
                    ) : (
                      <span id="eval-limit-help" className="block text-xs leading-none text-enterprise-muted">{t('eval.submit.limitHint', { max: EVAL_MAX_EXAMPLES })}</span>
                    )}
                  </div>
                  <p className="text-xs leading-4 text-enterprise-muted">{t('eval.submit.holdoutHint')}</p>
                </div>
              </StepShell>

              <StepShell
                n={mode === 'single' ? 3 : 4}
                title={t('eval.submit.scorer')}
                desc={t('eval.submit.step4Desc')}
                current={step === 4}
                done={submit.isSuccess}
                unlocked={canShowStep4}
                summary={t(`eval.scorers.${scorerType}`)}
                lockedHint={t('eval.submit.locked')}
                onOpen={() => setStep(4)}
                idPrefix="eval-step"
              >
                <div className={`grid gap-3 ${scorerType === 'judge' ? 'md:grid-cols-1' : 'md:grid-cols-[1fr_150px_150px]'}`}>
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium tracking-tight text-enterprise-muted">{t('eval.scorerTypeLabel')}</span>
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('eval.aria.scorerType')}>
                      {SCORER_TYPES.map((s) => {
                        const isSelected = scorerType === s
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setScorerType(s)}
                            aria-pressed={isSelected}
                            className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${isSelected ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:opacity-90' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
                          >
                            {s}
                            <span className={`hidden text-xs leading-none md:inline ${isSelected ? 'text-white/70' : 'text-enterprise-subtle'}`}>{t(`eval.scorers.${s}`)}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  {scorerType !== 'judge' ? (
                    <>
                      <div className="space-y-1.5">
                        <span className="block text-xs font-medium tracking-tight text-enterprise-muted">{t('eval.submit.caseSensitive')}</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={caseSensitive}
                          onClick={() => setCaseSensitive((v) => !v)}
                          className="inline-flex h-8 items-center gap-2 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tracking-tight text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
                        >
                          <span aria-hidden="true" className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors motion-reduce:transition-none ${caseSensitive ? 'bg-enterprise-indigo' : 'bg-enterprise-dim'}`}>
                            <span className={`absolute left-0.5 h-3 w-3 rounded-full bg-white transition-transform motion-reduce:transition-none ${caseSensitive ? 'translate-x-3' : 'translate-x-0'}`} />
                          </span>
                          {caseSensitive ? t('common.yes') : t('common.no')}
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        <span className="block text-xs font-medium tracking-tight text-enterprise-muted">{t('eval.submit.trimWhitespace')}</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={trimWhitespace}
                          onClick={() => setTrimWhitespace((v) => !v)}
                          className="inline-flex h-8 items-center gap-2 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tracking-tight text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
                        >
                          <span aria-hidden="true" className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors motion-reduce:transition-none ${trimWhitespace ? 'bg-enterprise-indigo' : 'bg-enterprise-dim'}`}>
                            <span className={`absolute left-0.5 h-3 w-3 rounded-full bg-white transition-transform motion-reduce:transition-none ${trimWhitespace ? 'translate-x-3' : 'translate-x-0'}`} />
                          </span>
                          {trimWhitespace ? t('common.yes') : t('common.no')}
                        </button>
                      </div>
                    </>
                  ) : null}
                </div>

                {scorerType === 'judge' ? (
                  <div className="mt-3 space-y-3">
                    <div className="grid gap-3 md:grid-cols-[280px_1fr]">
                      <div className="space-y-1.5">
                        <Label htmlFor="eval-judge-model" className="block">{t('eval.modelLabel')}</Label>
                        <Select
                          id="eval-judge-model"
                          value={judgeModelId}
                          onChange={(e) => {
                            setJudgeModelId(e.target.value)
                            setJudgeVersionId('')
                          }}
                          aria-label={t('eval.aria.selectJudgeModel')}
                          className="h-9 rounded-none border-enterprise-border bg-enterprise-surface font-mono text-xs text-enterprise-text focus-visible:ring-enterprise-indigo"
                        >
                          <option value="">{modelsQ.isLoading ? t('common.loading') : t('eval.submit.selectModel')}</option>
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
                        <span className="block text-xs font-medium tracking-tight text-enterprise-muted">{t('eval.submit.judgeVersion')}</span>
                        {!judgeModelId ? (
                          <div className="flex min-h-9 items-center rounded-none border border-enterprise-border bg-enterprise-raised px-3 py-2 text-xs text-enterprise-muted">{t('eval.submit.selectModelFirst')}</div>
                        ) : judgeVersionsQ.isLoading ? (
                          <div className="flex min-h-9 items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface px-3 py-2">
                            <span className="h-3 w-3 animate-spin rounded-full border-2 border-enterprise-muted border-t-transparent motion-reduce:animate-none" aria-hidden="true" />
                            <span className="text-xs text-enterprise-muted">{t('eval.loadingVersions')}</span>
                          </div>
                        ) : judgeVersionOptions.length === 0 ? (
                          <div className="flex min-h-9 items-center rounded-none border border-dashed border-enterprise-border bg-enterprise-bg px-3 py-2 text-xs text-enterprise-muted">{t('eval.submit.noAvailableVersion')}</div>
                        ) : (
                          versionChips(judgeVersionOptions, judgeVersionId, '', setJudgeVersionId, t('eval.aria.selectJudgeVersion'))
                        )}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="eval-judge-rubric">{t('eval.submit.judgeRubric')}</Label>
                      <Textarea
                        id="eval-judge-rubric"
                        rows={2}
                        value={rubric}
                        onChange={(e) => setRubric(e.target.value)}
                        placeholder={t('eval.submit.judgeRubricPlaceholder')}
                        aria-label={t('eval.aria.judgeRubric')}
                        className="min-h-[56px] rounded-none border-enterprise-border bg-enterprise-surface text-xs focus-visible:ring-enterprise-indigo"
                      />
                      <span className="block text-xs leading-none text-enterprise-muted">{t('eval.submit.judgeHint')}</span>
                    </div>
                  </div>
                ) : null}

                <div className="mt-4 space-y-2 border-t border-enterprise-border pt-4">
                  <span className="block text-xs font-medium tracking-tight text-enterprise-muted">{t('eval.submit.pricingTitle')}</span>
                  {tiersQ.isError ? (
                    <p className="text-xs leading-4 text-enterprise-danger">
                      {t('eval.submit.quoteFailed')}：{explainQuoteError(tiersQ.error, 'eval', t, 'eval.submit.quoteFailedGeneric')}
                      <Button type="button" variant="secondary" size="sm" onClick={() => void tiersQ.refetch()} className="ml-2 h-6 min-h-6 px-2.5 text-xs">{t('eval.submit.quoteRetry')}</Button>
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('eval.submit.pricingTitle')}>
                    <button
                      type="button"
                      onClick={() => setPricingTierId('')}
                      aria-pressed={pricingTierId === ''}
                      className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${pricingTierId === '' ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:bg-enterprise-strong' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
                    >
                      {t('eval.submit.pricingMeasured')}
                    </button>
                    {modeTiers.map((tier) => {
                      const isSelected = pricingTierId === tier.id
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => setPricingTierId(tier.id)}
                          aria-pressed={isSelected}
                          title={tier.id}
                          className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${isSelected ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:bg-enterprise-strong' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
                        >
                          {tier.label}
                          <span className={`font-mono text-xs leading-none ${isSelected ? 'text-white/70' : 'text-enterprise-subtle'}`}>{t('eval.submit.tierExamples', { count: formatCount(tier.examplesCount, locale) })}</span>
                        </button>
                      )
                    })}
                  </div>
                  {pricingTierId === '' ? (
                    <p className="text-xs leading-4 text-enterprise-muted">{t('eval.submit.pricingMeasuredHint')}</p>
                  ) : selectedTier ? (
                    <p className="text-xs leading-4 text-enterprise-muted">
                      {selectedTier.mode === 'paired' && selectedTier.pointDelta !== undefined
                        ? t('eval.submit.tierClaimPaired', { delta: selectedTier.pointDelta })
                        : selectedTier.mode === 'single' && selectedTier.targetHalfWidth !== undefined
                          ? t('eval.submit.tierClaimSingle', { halfWidth: selectedTier.targetHalfWidth })
                          : t('eval.submit.pricingTierHint')}
                    </p>
                  ) : null}
                  {pricingTierId !== '' ? (
                    <div className="border border-enterprise-border bg-enterprise-bg p-3 text-xs leading-4 text-enterprise-muted" aria-live="polite" aria-busy={quoteQ.isLoading}>
                      {tierTooFewText ? (
                        <p className="text-enterprise-danger">{tierTooFewText}</p>
                      ) : quoteQ.isLoading ? (
                        <span>{t('eval.submit.quoteLoading')}</span>
                      ) : quoteQ.isError ? (
                        <span className="inline-flex flex-wrap items-center gap-2 text-enterprise-danger">
                          <span>{t('eval.submit.quoteFailed')}：{explainQuoteError(quoteQ.error, 'eval', t, 'eval.submit.quoteFailedGeneric')}</span>
                          <Button type="button" variant="secondary" size="sm" onClick={() => void quoteQ.refetch()} className="h-7 min-h-7 px-2.5 text-xs">{t('eval.submit.quoteRetry')}</Button>
                        </span>
                      ) : quoteQ.data ? (
                        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <span className="font-mono text-sm font-semibold tabular-nums text-enterprise-text">{formatPrice(quoteQ.data.priceCents / 100, { locale })}</span>
                          <span>{t(mode === 'paired' ? 'eval.submit.quoteSamplesPaired' : 'eval.submit.quoteSamplesSingle', { count: formatCount(quoteQ.data.samples, locale) })}</span>
                          <span>{t(quoteQ.data.chargedOn === 'reserved_window' ? 'eval.detail.quoteChargedOnReserved' : 'eval.detail.quoteChargedOnCompletion')}</span>
                        </span>
                      ) : (
                        <span>{t('eval.submit.quoteRequiredHint')}</span>
                      )}
                    </div>
                  ) : null}
                </div>

                <div className="mt-4">
                  <ProjectSelect id="eval-project" value={projectId} onChange={setProjectId} />
                  <p className={ec.overlap ? 'mt-3 text-sm font-semibold text-enterprise-danger' : 'mt-3 text-xs text-enterprise-muted'} role="status">{ec.overlapState === 'overlap' ? t('studio.overlap') : ec.overlapState === 'independent' ? t('studio.independent') : t('studio.unverified')}</p>
                </div>

                <div className="sticky bottom-0 z-10 mt-4 space-y-1.5 border-t border-enterprise-border bg-enterprise-surface py-3">
                  <p className="text-xs leading-5 text-enterprise-muted">{fee}</p>
                  <Button
                    onClick={ec.prepare}
                    loading={submit.isPending}
                    disabled={!canSubmit}
                    className="w-full rounded-full focus-visible:ring-enterprise-indigo focus-visible:ring-offset-enterprise-bg"
                  >
                    {t('eval.submit.submitButton')} <span aria-hidden="true" className="ml-1">→</span>
                  </Button>
                  {!canSubmit && !submit.isPending && submitBlockReason ? (
                    <p className="text-center text-xs leading-4 text-enterprise-muted">{submitBlockReason}</p>
                  ) : null}
                  <p className="text-center text-xs leading-4 text-enterprise-subtle">{t('eval.submit.quickSubmit')}</p>
                </div>

                {err && (
                  <ListError message={err} onRetry={canSubmit ? ec.prepare : undefined} className="mt-4" />
                )}
              </StepShell>
            </div>
            <ConfirmDialog open={ec.confirming} onOpenChange={ec.dismiss} onConfirm={ec.confirm} variant="default"
              title={t('studio.confirm')} description={confirmText} confirmText={ec.overlap ? t('studio.fitOnly') : t('studio.confirm')} />
          </BlueprintGridCell>
        </BlueprintGrid>
        ) : null
}
