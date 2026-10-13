import { useState } from 'react'
import { useLocale } from '@/stores/locale'
import { shortId } from '@/lib/unwrap'
import { formatApiError } from '@/lib/api'
import { formatCount } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Search } from 'lucide-react'
import { CopyableId } from '@/components/CopyableId'
import { StepShell } from '@/components/StepShell'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { TRAINING_POLL_MS } from '@/lib/constants'
import { useTranslation } from 'react-i18next'
import { METHOD_ORDER } from './constants'
import type { useJobForm } from './useJobForm'
import type { useJobActions } from './useJobActions'
import { JobErrorHint } from './JobErrorHint'
import { JobFormAdvanced } from './JobFormAdvanced'
import { ProjectSelect } from '@/components/ProjectSelect'

type JobFormProps = {
  form: ReturnType<typeof useJobForm>
  actions: ReturnType<typeof useJobActions>
  stateCounts: Map<string, number>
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
    gpuType,
    setGpuType,
    gpuCount,
    setGpuCount,
    datasetSearch,
    setDatasetSearch,
    projectId,
    setProjectId,
    datasets,
    modelsQ,
    versionsQ,
    datasetOptions,
    modelOptions,
    versionOptions,
    availableVersionCount,
    catalogTypes,
    filteredDatasets,
    recommendedForMethod,
    isRecommendedGpu,
    gpuHint,
  } = form
  const { submit, submitErr, submitIsQuotaError, submitIsUpstreamUnreachable } = actions

  // 分步手风琴 — 同部署向导：1 基础模型+版本 → 2 数据集 → 3 方法与算力+提交
  const step1Done = !!baseModelId && !!baseVersionId
  const step2Done = !!datasetId
  const [step, setStep] = useState<number>(() => (!step1Done ? 1 : !step2Done ? 2 : 3))

  // 上游已提交值变化 → 下游失效；当前步若变得不可达，退回最深可达处（done 行仍可点回）
  const retreatStep = (m: string, v: string, d: string) => {
    const reach2 = !!(m && v) || !!d
    const reach3 = !!d || submit.isSuccess
    setStep((s) => Math.min(s, reach3 ? 3 : reach2 ? 2 : 1))
  }
  const handleModelChange = (id: string) => {
    setBaseModelId(id)
    setBaseVersionId('')
    retreatStep(id, '', datasetId)
  }
  // 版本芯片选定即提交本步 → 自动进数据集步；高级里的手动输入不抢跳，只做失效回退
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

  // 折叠摘要行 — mono 可截断；第 3 步沿用提交 toast 的 method · gpuType×count 格式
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
  const step3Summary = `${method} · ${gpuType}×${gpuCount === '' ? 1 : gpuCount}`

  const canSubmit = !!baseModelId && !!baseVersionId && !!datasetId && !submit.isPending

  // submit — the form values ride the mutate call as the payload; the actions
  // module never holds form state.
  const handleSubmit = () => submit.mutate({ baseModelId, baseVersionId, datasetId, method, gpuType, gpuCount, projectId })

  const handleCardKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) {
      e.preventDefault()
      handleSubmit()
    }
  }

  // submit — progressive disclosure: 3 个 StepShell 手风琴步
  return (
    <BlueprintGrid cols={1} className="gap-px bg-enterprise-border border-0">
      <BlueprintGridCell className="bg-enterprise-surface p-4">
        <div className="space-y-4" onKeyDown={handleCardKeyDown}>
          <div>
            <h2 className="text-sm font-semibold text-enterprise-text">{t('training.submit.title')}</h2>
            <p className="mt-1 text-xs leading-4 text-enterprise-muted">{t('training.submit.desc', { ms: TRAINING_POLL_MS })}</p>
          </div>

          <div className="space-y-3">
            {/* 第 1 步：基础模型 + 就绪版本芯片 — 只换模型不跳步，选定版本才提交本步 */}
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
                              className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${isSelected ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:bg-enterprise-strong' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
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
              </div>
            </StepShell>

            {/* 第 2 步：数据集 — 搜索 + 卡片网格留在步体内，选中即进下一步 */}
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
                      <button type="button" onClick={() => datasets.refetch()} className="ml-2 inline-flex min-h-6 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 text-xs font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('training.retry')}</button>
                    </div>
                  ) : filteredDatasets.length === 0 ? (
                    <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-4 text-center">
                      <p className="text-xs text-enterprise-muted">{datasetOptions.length === 0 ? t('training.noDatasetCreate') : t('training.noMatchSearch', { q: datasetSearch })}</p>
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
                              <span className="mt-0.5 block truncate font-mono text-xs text-enterprise-muted">{shortId(id)} · {fmt} · {t('training.rows', { count: formatCount(Number(rowCount), locale) })}</span>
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
                      <button type="button" onClick={() => handleDatasetPick('')} className="ml-1 inline-flex h-6 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 text-xs text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('training.clearSelection')}</button>
                    </div>
                  ) : (
                    <span className="block text-xs leading-none text-enterprise-muted">{t('training.form.datasetHint')}</span>
                  )}
                </div>
              </div>
            </StepShell>

            {/* 第 3 步：方法 + 算力 + 提交 — done = 提交成功 */}
            <StepShell
              n={3}
              title={t('training.form.methodAndGpu')}
              desc={t('training.form.stepMethodDesc')}
              current={step === 3}
              done={submit.isSuccess}
              unlocked={step2Done}
              summary={step3Summary}
              lockedHint={t('training.form.locked')}
              onOpen={() => setStep(3)}
              idPrefix="training-step"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="ml-auto hidden text-xs text-enterprise-subtle md:inline">{t('training.recommendBadge')}</span>
                </div>
                <div className="space-y-3">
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
                            className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${isSelected ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:bg-enterprise-strong' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
                            title={t(`training.methods.${m}`, { defaultValue: m })}
                          >
                            {m}
                            <span className={`hidden text-xs leading-none md:inline ${isSelected ? 'text-white/70' : 'text-enterprise-subtle'}`}>{t(`training.methods.${m}`, { defaultValue: '' })}</span>
                          </button>
                        )
                      })}
                    </div>
                    <span className="block text-xs leading-none text-enterprise-subtle">{t('training.form.selectMethod')}</span>
                  </div>

                  <div className="grid gap-3 md:grid-cols-[1fr_140px]">
                    <div className="space-y-1.5">
                      <Label htmlFor="gpuType">{t('training.gpuTypeLabel')}</Label>
                      <Select
                        id="gpuType"
                        value={gpuType}
                        onChange={(e) => setGpuType(e.target.value)}
                        aria-label={t('training.aria.gpuType')}
                        className="h-9 rounded-none border-enterprise-border bg-enterprise-surface font-mono text-xs text-enterprise-text focus-visible:ring-enterprise-indigo"
                      >
                        {catalogTypes.map((g) => {
                          const isRec = recommendedForMethod.includes(g.name)
                          const labelBase = g.vramGb != null ? `${g.name} · ${g.vramGb}GB` : g.name
                          return (
                            <option key={g.name} value={g.name}>
                              {isRec ? t('training.recommended', { base: labelBase }) : labelBase}
                            </option>
                          )
                        })}
                      </Select>
                      <span className="flex items-center gap-1.5 text-xs leading-4 text-enterprise-muted" aria-live="polite">
                        <span aria-hidden="true" className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${isRecommendedGpu ? 'bg-enterprise-indigo' : 'bg-enterprise-muted'}`} />
                        {gpuHint}
                        {isRecommendedGpu ? <span className="inline-flex items-center rounded-full border border-enterprise-indigo/20 bg-enterprise-indigo/10 px-1.5 py-0 text-xs leading-none text-enterprise-indigo">{t('training.recommendTag')}</span> : null}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium tracking-tight text-enterprise-muted">{t('training.gpuCountLabel')}</span>
                      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('training.aria.gpuCount')}>
                        {[1, 2, 4, 8].map((n) => {
                          const isSelected = gpuCount === n
                          return (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setGpuCount(n)}
                              aria-pressed={isSelected}
                              className={`inline-flex min-h-7 items-center rounded-full border px-3 py-1 font-mono text-xs font-medium tracking-tight tabular-nums motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${isSelected ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:opacity-90' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
                            >
                              {n}
                            </button>
                          )
                        })}
                      </div>
                      <span className="block text-xs leading-none text-enterprise-muted">{t('training.gpuCountHint')}</span>
                    </div>
                  </div>
                </div>

                {/* gh #199 — optional client-project attribution on the submit */}
                <ProjectSelect id="job-project" value={projectId} onChange={setProjectId} />

                {/* 提交 — 步内通栏，算力行保持纯选择 */}
                <div className="space-y-1.5 border-t border-enterprise-border pt-4">
                  <Button
                    onClick={handleSubmit}
                    loading={submit.isPending}
                    disabled={!canSubmit}
                    className="w-full rounded-full focus-visible:ring-enterprise-indigo focus-visible:ring-offset-enterprise-bg"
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
            </StepShell>
          </div>

          {/* Advanced disclosure — 跨步手动回退 + 自定义显卡 + 服务端筛选；放在手风琴外，编辑手动 ID 不会因跳步被卸载 */}
          <JobFormAdvanced
            form={form}
            stateCounts={stateCounts}
            filterState={filterState}
            setFilterState={setFilterState}
            onModelChange={handleModelChange}
            onVersionEdit={handleVersionEdit}
            onDatasetEdit={handleDatasetEdit}
          />
        </div>
      </BlueprintGridCell>
    </BlueprintGrid>
  )
}
