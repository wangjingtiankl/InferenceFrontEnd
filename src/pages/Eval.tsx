import { useState, useMemo, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useLocale } from '@/stores/locale'
import { formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { evalsKeys, fetchEvalRuns, createEvalRun } from '@/lib/resources/evals'
import { fetchDatasets, datasetsKeys } from '@/lib/resources/datasets'
import { fetchModels, fetchModelVersions, modelsKeys } from '@/lib/resources/models'
import { shortId, formatDateTimeLocale } from '@/lib/unwrap'
import { formatCount, formatPrice } from '@/lib/format'
import { EVAL_POLL_MS } from '@/lib/constants'
import { isEvalActive } from '@/lib/states'
import { Button } from '@/components/ui/button'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { Search } from '@/components/ui/icon'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { useToast } from '@/components/ui/toast'
import { PageHeader } from '@/components/PageHeader'
import { StepShell } from '@/components/StepShell'
import { BlueprintShell, BlueprintGrid, BlueprintGridCell, NumberedRow } from '@/components/blueprint'
import type { EvalRun, Dataset, Model, ModelVersion } from '@/types/api'

const SCORER_TYPES: Array<EvalRun['scorer']['type']> = ['exact_match', 'contains', 'judge']
// Backend eval.maxExamples default (frontend-contract.md §7.6)
const EVAL_MAX_EXAMPLES = 200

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

export function Eval() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [candidateModelId, setCandidateModelId] = useState('')
  const [candidateVersionId, setCandidateVersionId] = useState('')
  const [baseModelId, setBaseModelId] = useState('')
  const [baseVersionId, setBaseVersionId] = useState('')
  const [datasetId, setDatasetId] = useState('')
  const [scorerType, setScorerType] = useState<EvalRun['scorer']['type']>('contains')
  const [caseSensitive, setCaseSensitive] = useState(false)
  const [trimWhitespace, setTrimWhitespace] = useState(true)
  const [judgeModelId, setJudgeModelId] = useState('')
  const [judgeVersionId, setJudgeVersionId] = useState('')
  const [rubric, setRubric] = useState('')
  const [limit, setLimit] = useState('')
  const [datasetSearch, setDatasetSearch] = useState('')
  const [err, setErr] = useState<string | null>(null)
  // 发起评测表单收进可折叠面板 — 评测列表上移为主区；空态 CTA / 页头按钮展开；深链预选时默认展开
  const [formOpen, setFormOpen] = useState(
    () => !!(searchParams.get('candidateVersionId') || searchParams.get('baseVersionId') || searchParams.get('datasetId')),
  )
  // 步骤手风琴（与部署页 StepShell 同一模式）— 深链预选时落在第一个未完成步
  const [step, setStep] = useState<number>(() => {
    const cv = searchParams.get('candidateVersionId')
    const bv = searchParams.get('baseVersionId')
    const ds = searchParams.get('datasetId')
    if (cv && bv && ds) return 4
    if (cv && bv) return 3
    if (cv) return 2
    return 1
  })
  const openForm = () => {
    setFormOpen(true)
    // 展开时落在第一个未完成步，而不是总回第 1 步
    const next = !candidateVersionId ? 1 : !baseVersionId ? 2 : !datasetId ? 3 : 4
    setStep(next)
    requestAnimationFrame(() => {
      const target = next === 1 ? 'eval-candidate-model' : next === 2 ? 'eval-base-model' : `eval-step-${next}`
      document.getElementById(target)?.focus()
    })
  }

  // 数据集行/模型详情深链：/eval?candidateVersionId=…&baseVersionId=…&datasetId=… 预选
  useEffect(() => {
    const cv = searchParams.get('candidateVersionId')
    const bv = searchParams.get('baseVersionId')
    const ds = searchParams.get('datasetId')
    if (cv) setCandidateVersionId(cv)
    if (bv) setBaseVersionId(bv)
    if (ds) setDatasetId(ds)
    // 深链预选同步步进 — 只向前挪，不抢用户已走到的更后面步骤
    if (cv && bv && ds) setStep((s) => (s < 4 ? 4 : s))
    else if (cv && bv) setStep((s) => (s < 3 ? 3 : s))
    else if (cv) setStep((s) => (s < 2 ? 2 : s))
  }, [searchParams])

  const runsQ = useOrgQuery(
    evalsKeys.runs,
    (orgId) => fetchEvalRuns(orgId),
    {
      pollWhile: (data) => (data ?? []).some((r) => isEvalActive(r.state)),
      pollMs: EVAL_POLL_MS,
    },
  )

  const datasetsQ = useOrgQuery(datasetsKeys.list, (orgId) => fetchDatasets(orgId))

  const modelsQ = useOrgQuery(modelsKeys.list, (orgId) => fetchModels(orgId))

  const candidateVersionsQ = useOrgQuery(
    modelsKeys.versions(candidateModelId),
    (orgId) => fetchModelVersions(orgId, candidateModelId),
    { enabled: !!candidateModelId },
  )

  const baseVersionsQ = useOrgQuery(
    modelsKeys.versions(baseModelId),
    (orgId) => fetchModelVersions(orgId, baseModelId),
    { enabled: !!baseModelId },
  )

  const judgeVersionsQ = useOrgQuery(
    modelsKeys.versions(judgeModelId),
    (orgId) => fetchModelVersions(orgId, judgeModelId),
    { enabled: !!judgeModelId && scorerType === 'judge' },
  )

  const submit = useOrgMutation(
    (orgId) => {
      const parsedLimit = Number(limit)
      return createEvalRun(orgId, {
        candidateVersionId,
        baseVersionId,
        datasetId,
        scorer:
          scorerType === 'judge'
            ? { type: 'judge', judgeVersionId, rubric }
            : { type: scorerType, caseSensitive, trimWhitespace },
        ...(Number.isFinite(parsedLimit) && parsedLimit > 0 ? { limit: Math.floor(parsedLimit) } : {}),
      })
    },
    {
      onSuccess: (run) => {
        setErr(null)
        void qc.invalidateQueries({ queryKey: evalsKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('eval.toast.submittedTitle'), description: t('eval.toast.submittedDesc', { examples: run.examplesCount }) })
        navigate(`/eval/${run.id}`)
      },
      onError: (e) => {
        const msg = formatApiError(e, 'Submit failed')
        setErr(msg)
        toast({ variant: 'error', title: t('eval.toast.submitFailed'), description: msg })
      },
    },
  )

  if (!activeOrgId) {
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader titleKey="eval.title" />
        </div>
        <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-8 text-center">
          <p className="text-sm font-medium text-enterprise-text">{t('common.noOrgTitle')}</p>
          <a href="/" className="mt-4 inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('common.selectOrg')}</a>
        </div>
      </BlueprintShell>
    )
  }

  const runs = (runsQ.data as unknown as EvalRun[] | undefined) ?? []
  const datasetOptions = (datasetsQ.data as unknown as Dataset[] | undefined) ?? []
  const modelOptions = (modelsQ.data as unknown as Model[] | undefined) ?? []
  // 评测集只接受 jsonl（§7.6）— 其余格式禁选并提示
  const jsonlDatasets = datasetOptions.filter((d) => (d as unknown as Record<string, unknown>).format === 'jsonl')
  const candidateVersionOptions = ((candidateVersionsQ.data as unknown as ModelVersion[] | undefined) ?? []).filter(
    (v) => (v as unknown as Record<string, unknown>).lifecycleState === 'available',
  )
  const baseVersionOptions = ((baseVersionsQ.data as unknown as ModelVersion[] | undefined) ?? []).filter(
    (v) => (v as unknown as Record<string, unknown>).lifecycleState === 'available',
  )
  const judgeVersionOptions = ((judgeVersionsQ.data as unknown as ModelVersion[] | undefined) ?? []).filter(
    (v) => (v as unknown as Record<string, unknown>).lifecycleState === 'available',
  )

  const filteredDatasets = useMemo(() => {
    const q = datasetSearch.trim().toLowerCase()
    if (!q) return jsonlDatasets
    return jsonlDatasets.filter((d) => {
      const r = d as unknown as Record<string, unknown>
      const name = String(r.name ?? '').toLowerCase()
      const id = String(r.id ?? '').toLowerCase()
      return name.includes(q) || id.includes(q)
    })
  }, [jsonlDatasets, datasetSearch])

  const sameVersion = !!candidateVersionId && candidateVersionId === baseVersionId
  const parsedLimit = Number(limit)
  const limitInvalid = limit !== '' && (!Number.isFinite(parsedLimit) || parsedLimit <= 0 || parsedLimit > EVAL_MAX_EXAMPLES)
  const judgeIncomplete = scorerType === 'judge' && (!judgeVersionId || rubric.trim() === '')
  const canSubmit = !!candidateVersionId && !!baseVersionId && !!datasetId && !sameVersion && !limitInvalid && !judgeIncomplete && !submit.isPending

  // 步骤解锁链 — 每步的 done 谓词即下一步的解锁条件（与部署向导 canShow* 一致）
  const canShowStep2 = !!candidateVersionId
  const canShowStep3 = canShowStep2 && !!baseVersionId
  const canShowStep4 = canShowStep3 && !!datasetId

  // 折叠行摘要（mono，行尾可截断）— 模型名 · 版本短 id；深链只带版本 id 时退化为短 id
  const candidateModel = modelOptions.find((m) => String((m as unknown as Record<string, unknown>).id ?? '') === candidateModelId)
  const baseModel = modelOptions.find((m) => String((m as unknown as Record<string, unknown>).id ?? '') === baseModelId)
  const selectedDataset = datasetOptions.find((d) => String((d as unknown as Record<string, unknown>).id ?? '') === datasetId)
  const candidateSummary = candidateVersionId
    ? `${candidateModel ? `${String((candidateModel as unknown as Record<string, unknown>).name ?? shortId(candidateModelId))} · ` : ''}${shortId(candidateVersionId)}`
    : undefined
  const baseSummary = baseVersionId
    ? `${baseModel ? `${String((baseModel as unknown as Record<string, unknown>).name ?? shortId(baseModelId))} · ` : ''}${shortId(baseVersionId)}`
    : undefined
  const datasetSummary = datasetId
    ? `${selectedDataset ? `${String((selectedDataset as unknown as Record<string, unknown>).name ?? shortId(datasetId))} · ` : ''}${shortId(datasetId)}`
    : undefined

  // 选完版本/数据集即前进；改模型只清版本（沿用原 onChange 逻辑），后续步因解锁谓词失效自动重锁 —
  // 模型 Select 只在自己的当前步渲染，用户不会停在刚被重锁的步上
  const pickCandidateVersion = (id: string) => {
    setCandidateVersionId(id)
    if (id) setStep(2)
  }
  const pickBaseVersion = (id: string) => {
    setBaseVersionId(id)
    if (id) setStep(3)
  }
  const pickDataset = (id: string) => {
    setDatasetId(id)
    if (id) setStep(4)
  }

  const hasActive = runs.some((r) => isEvalActive(r.state))
  const isPolling = hasActive && !runsQ.isError

  const handleCardKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) {
      e.preventDefault()
      submit.mutate()
    }
  }

  return (
    <BlueprintShell>
      <div className="space-y-0">
        {/* header — title + live indicator */}
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="eval.title"
            actions={
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 py-1 text-xs tabular-nums text-enterprise-muted">
                  <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 rounded-full motion-reduce:animate-none ${isPolling ? 'bg-enterprise-indigo landing-status-pulse' : 'bg-enterprise-border'}`} />
                  <span className="min-w-[3ch] text-center">{isPolling ? t('common.live') : t('common.idle')}</span>
                </span>
                <span className="sr-only" aria-live="polite" aria-atomic="true">
                  {isPolling ? t('eval.polling', { s: EVAL_POLL_MS / 1000 }) : t('eval.pollingPaused')}
                </span>
                <button
                  type="button"
                  onClick={() => (formOpen ? setFormOpen(false) : openForm())}
                  aria-expanded={formOpen}
                  aria-controls="eval-form-panel"
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-enterprise-indigo px-4 text-xs font-medium tabular-nums text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                >
                  <span aria-hidden="true">{formOpen ? '−' : '+'}</span>
                  {t('eval.submit.title')}
                </button>
              </>
            }
          />
        </div>

        {/* submit — candidate vs base over one dataset（默认折叠，列表为主区） */}
        {formOpen ? (
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border border-0" id="eval-form-panel">
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-4" onKeyDown={handleCardKeyDown}>
              <div>
                <h2 className="text-sm font-semibold text-enterprise-text">{t('eval.submit.title')}</h2>
                <p className="mt-1 text-xs leading-4 text-enterprise-muted">{t('eval.submit.desc', { s: EVAL_POLL_MS / 1000 })}</p>
              </div>

              {/* 步骤手风琴 — 与部署页同一套 StepShell：当前步展开、完成步折叠摘要、未到步锁定占位 */}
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

              <StepShell
                n={3}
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
                      {t('eval.loadFailed')} {datasetsQ.error instanceof Error ? datasetsQ.error.message : t('common.failed')}
                      <button type="button" onClick={() => datasetsQ.refetch()} className="ml-2 inline-flex min-h-6 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 text-xs font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('common.retry')}</button>
                    </div>
                  ) : filteredDatasets.length === 0 ? (
                    <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-4 text-center">
                      <p className="text-xs text-enterprise-muted">{jsonlDatasets.length === 0 ? t('eval.noJsonlDataset') : t('eval.noMatchSearch', { q: datasetSearch })}</p>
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
                  {/* 样本上限 — 可选，留空取后端默认；从打分区挪入数据集步（仍是 #eval-limit） */}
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
                      className={`h-8 font-mono text-xs focus-visible:ring-enterprise-indigo ${limitInvalid ? 'border-enterprise-danger' : 'border-enterprise-border'}`}
                    />
                    <span className="block text-xs leading-none text-enterprise-muted">{t('eval.submit.limitHint', { max: EVAL_MAX_EXAMPLES })}</span>
                  </div>
                </div>
              </StepShell>

              <StepShell
                n={4}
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

                {/* judge scorer — an org version grades each output PASS/FAIL (§7.6) */}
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

                {/* submit */}
                <div className="mt-4 space-y-1.5 border-t border-enterprise-border pt-4">
                  <Button
                    onClick={() => submit.mutate()}
                    loading={submit.isPending}
                    disabled={!canSubmit}
                    className="w-full rounded-full focus-visible:ring-enterprise-indigo focus-visible:ring-offset-enterprise-bg"
                  >
                    {t('eval.submit.submitButton')} <span aria-hidden="true" className="ml-1">→</span>
                  </Button>
                  <p className="text-center text-xs leading-4 text-enterprise-subtle">{t('eval.submit.quickSubmit')}</p>
                </div>

                {err && (
                  <div className="mt-4 rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-3">
                    <span className="break-all font-mono text-xs text-enterprise-danger">{err}</span>
                    <button type="button" onClick={() => submit.mutate()} disabled={!canSubmit} className="ml-2 inline-flex min-h-6 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 text-xs font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo disabled:opacity-40">{t('common.retry')}</button>
                  </div>
                )}
              </StepShell>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
        ) : null}

        {/* list states */}
        {runsQ.isLoading ? (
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
        ) : runsQ.isError ? (
          <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
            <p className="text-sm font-medium text-enterprise-text">{t('eval.list.failedTitle')}</p>
            <p className="mt-1 break-all font-mono text-xs leading-5 text-enterprise-muted">{runsQ.error instanceof Error ? runsQ.error.message : t('common.failed')}</p>
            <button type="button" onClick={() => runsQ.refetch()} className="mt-3 inline-flex min-h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('common.retry')}</button>
          </div>
        ) : runs.length === 0 ? (
          <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-8 text-center">
            <p className="text-sm font-medium text-enterprise-text">{t('eval.list.emptyTitle')}</p>
            <p className="mx-auto mt-1 max-w-[60ch] text-xs leading-5 text-enterprise-muted">{t('eval.list.emptyDesc')}</p>
            <button type="button" onClick={openForm} className="mt-4 inline-flex min-h-9 items-center rounded-full bg-enterprise-indigo px-5 text-xs font-medium tabular-nums text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('eval.submit.title')}</button>
          </div>
        ) : (
          <BlueprintGrid cols={1} className="gap-px bg-enterprise-border motion-list">
            {runs.map((r, idx) => {
              const num = String(idx + 1).padStart(2, '0')
              const h = humanStateLabel(r.state, { t, domain: 'eval' })
              return (
                <NumberedRow key={r.id} num={num} title={t('eval.list.runTitle', { candidate: shortId(r.candidateVersionId), base: shortId(r.baseVersionId) })} description={`${r.scorer.type} · ${t('eval.examplesCount', { count: formatCount(r.examplesCount, locale) })}`} href={`/eval/${r.id}`}>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={stateBadge(r.state)} className="font-mono text-xs tabular-nums" title={r.state}>{h.label}</Badge>
                    {r.candidateSummary && r.baseSummary ? (
                      <>
                        <span className="font-mono text-xs tabular-nums text-enterprise-muted">{t('eval.list.avgScores', { candidate: r.candidateSummary.avgScore.toFixed(2), base: r.baseSummary.avgScore.toFixed(2) })}</span>
                        {/* winner derived the same way the backend comparison does — same wire avgScore values */}
                        {(() => {
                          const w = r.candidateSummary!.avgScore > r.baseSummary!.avgScore ? 'candidate' : r.candidateSummary!.avgScore < r.baseSummary!.avgScore ? 'base' : 'tie'
                          return <Badge variant={w === 'candidate' ? 'success' : w === 'base' ? 'warning' : 'secondary'} className="px-1.5 py-0 font-mono text-xs tabular-nums">{t(`eval.report.winner.${w}`)}</Badge>
                        })()}
                        <span aria-hidden="true" className="text-enterprise-muted">·</span>
                        <span className="font-mono text-xs tabular-nums text-enterprise-muted">{formatPrice(r.candidateSummary.costCny + r.baseSummary.costCny, { locale })}</span>
                      </>
                    ) : r.error ? (
                      <span className="break-all text-enterprise-danger">{r.error}</span>
                    ) : null}
                    <span className="ml-1 inline-flex items-center gap-1">
                      <Link to={`/eval/${r.id}`} onClick={(e) => e.stopPropagation()} className="inline-flex h-7 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('eval.list.detail')}</Link>
                    </span>
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1 text-xs text-enterprise-muted">
                    <span>{t('eval.list.candidate')}</span> <CopyableId id={r.candidateVersionId} /> <span aria-hidden="true">·</span> <span>{t('eval.list.base')}</span> <CopyableId id={r.baseVersionId} /> <span aria-hidden="true">·</span> <span>{t('eval.list.dataset')}</span> <CopyableId id={r.datasetId} /> <span aria-hidden="true">·</span> <span className="font-mono">{formatDateTimeLocale(r.createdAt, locale)}</span>
                  </span>
                </NumberedRow>
              )
            })}
          </BlueprintGrid>
        )}
      </div>
    </BlueprintShell>
  )
}
