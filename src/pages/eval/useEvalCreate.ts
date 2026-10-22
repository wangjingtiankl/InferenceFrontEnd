import { useState, useMemo, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { evalsKeys, createEvalRun } from '@/lib/resources/evals'
import { fetchDatasets, datasetsKeys } from '@/lib/resources/datasets'
import { fetchModels, fetchModelVersions, modelsKeys } from '@/lib/resources/models'
import { shortId } from '@/lib/unwrap'
import { useToast } from '@/components/ui/toast'
import type { EvalRun, ModelVersion } from '@/types/api'

// Backend eval.maxExamples default (frontend-contract.md §7.6)
export const EVAL_MAX_EXAMPLES = 200

export function useEvalCreate() {
  const { t } = useTranslation()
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
  // gh #199 — optional client-project attribution; '' = unattributed (field
  // omitted from the submit body).
  const [projectId, setProjectId] = useState('')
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
    // oxlint-disable-next-line react/set-state-in-effect -- the URL is an external system; an effect is the documented way to sync it
    if (cv) setCandidateVersionId(cv)
    if (bv) setBaseVersionId(bv)
    if (ds) setDatasetId(ds)
    // 深链预选同步步进 — 只向前挪，不抢用户已走到的更后面步骤
    if (cv && bv && ds) setStep((s) => (s < 4 ? 4 : s))
    else if (cv && bv) setStep((s) => (s < 3 ? 3 : s))
    else if (cv) setStep((s) => (s < 2 ? 2 : s))
  }, [searchParams])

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
        ...(projectId ? { projectId } : {}),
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
        const msg = formatApiError(e, t('eval.toast.submitFailed'))
        setErr(msg)
        toast({ variant: 'error', title: t('eval.toast.submitFailed'), description: msg })
      },
    },
  )

  const datasetOptions = datasetsQ.data?.datasets ?? []
  const modelOptions = modelsQ.data?.models ?? []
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
  const limitInvalid = limit !== '' && (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > EVAL_MAX_EXAMPLES)
  const judgeIncomplete = scorerType === 'judge' && (!judgeVersionId || rubric.trim() === '')
  const canSubmit = !!candidateVersionId && !!baseVersionId && !!datasetId && !sameVersion && !limitInvalid && !judgeIncomplete && !submit.isPending
  // disabled 原因 — 第一个未过的门控即提示文案，不再笼统说「三项没选齐」
  const submitBlockReason = !candidateVersionId || !baseVersionId || !datasetId
    ? t('eval.submit.requiredHint')
    : sameVersion
      ? t('eval.submit.sameVersionHint')
      : limitInvalid
        ? t('eval.submit.limitInvalid', { max: EVAL_MAX_EXAMPLES })
        : judgeIncomplete
          ? t('eval.submit.judgeRequiredHint')
          : null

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

  const handleCardKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) {
      e.preventDefault()
      submit.mutate()
    }
  }

  return {
    candidateModelId, setCandidateModelId,
    candidateVersionId, setCandidateVersionId,
    baseModelId, setBaseModelId,
    baseVersionId, setBaseVersionId,
    datasetId, setDatasetId,
    scorerType, setScorerType,
    caseSensitive, setCaseSensitive,
    trimWhitespace, setTrimWhitespace,
    judgeModelId, setJudgeModelId,
    judgeVersionId, setJudgeVersionId,
    rubric, setRubric,
    limit, setLimit,
    datasetSearch, setDatasetSearch,
    projectId, setProjectId,
    err,
    formOpen, setFormOpen, openForm,
    step, setStep,
    datasetsQ, modelsQ, candidateVersionsQ, baseVersionsQ, judgeVersionsQ,
    submit,
    datasetOptions, modelOptions, jsonlDatasets,
    candidateVersionOptions, baseVersionOptions, judgeVersionOptions,
    filteredDatasets, sameVersion, limitInvalid, canSubmit, submitBlockReason,
    canShowStep2, canShowStep3, canShowStep4,
    candidateSummary, baseSummary, datasetSummary,
    pickCandidateVersion, pickBaseVersion, pickDataset,
    handleCardKeyDown,
  }
}

export type EvalCreate = ReturnType<typeof useEvalCreate>
