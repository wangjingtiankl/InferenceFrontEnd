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

export const EVAL_MAX_EXAMPLES = 200

export function useEvalCreate() {
  const { t } = useTranslation()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [mode, setMode] = useState<'paired' | 'single'>('paired')
  const [candidateModelId, setCandidateModelId] = useState('')
  const [candidateVersionId, setCandidateVersionId] = useState('')
  const [baseModelId, setBaseModelId] = useState('')
  const [baseVersionId, setBaseVersionId] = useState('')
  const [datasetId, setDatasetId] = useState('')
  const [scorerType, setScorerType] = useState<EvalRun['scorer']['type']>(() => {
    const s = searchParams.get('scorer')
    return s === 'exact_match' || s === 'contains' || s === 'judge' ? s : 'contains'
  })
  const [caseSensitive, setCaseSensitive] = useState(false)
  const [trimWhitespace, setTrimWhitespace] = useState(true)
  const [judgeModelId, setJudgeModelId] = useState('')
  const [judgeVersionId, setJudgeVersionId] = useState('')
  const [rubric, setRubric] = useState('')
  const [limit, setLimit] = useState('')
  const [datasetSearch, setDatasetSearch] = useState('')
  const [projectId, setProjectId] = useState(() => searchParams.get('projectId') ?? '')
  const [err, setErr] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(
    () => !!(searchParams.get('candidateVersionId') || searchParams.get('baseVersionId') || searchParams.get('datasetId') || searchParams.get('new')),
  )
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
    const next = !candidateVersionId ? 1 : mode === 'paired' && !baseVersionId ? 2 : !datasetId ? 3 : 4
    setStep(next)
    requestAnimationFrame(() => {
      const target = next === 1 ? 'eval-candidate-model' : next === 2 ? 'eval-base-model' : `eval-step-${next}`
      document.getElementById(target)?.focus()
    })
  }

  useEffect(() => {
    const cv = searchParams.get('candidateVersionId')
    const bv = searchParams.get('baseVersionId')
    const ds = searchParams.get('datasetId')
    const pid = searchParams.get('projectId')
    const isNew = searchParams.get('new')
    // oxlint-disable-next-line react/set-state-in-effect -- syncing URL query param
    if (cv) setCandidateVersionId(cv)
    if (bv) setBaseVersionId(bv)
    if (ds) setDatasetId(ds)
    if (pid) setProjectId(pid)
    const scorer = searchParams.get('scorer')
    if (scorer === 'exact_match' || scorer === 'contains' || scorer === 'judge') setScorerType(scorer)
    if (cv || bv || ds || isNew) setFormOpen(true)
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
        mode,
        candidateVersionId,
        ...(mode === 'paired' ? { baseVersionId } : {}),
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

  const sameVersion = mode === 'paired' && !!candidateVersionId && candidateVersionId === baseVersionId
  const parsedLimit = Number(limit)
  const limitInvalid = limit !== '' && (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > EVAL_MAX_EXAMPLES)
  const judgeIncomplete = scorerType === 'judge' && (!judgeVersionId || rubric.trim() === '')
  const baseSatisfied = mode === 'single' || !!baseVersionId
  const canSubmit = !!candidateVersionId && baseSatisfied && !!datasetId && !sameVersion && !limitInvalid && !judgeIncomplete && !submit.isPending
  const submitBlockReason = !candidateVersionId || !baseSatisfied || !datasetId
    ? t('eval.submit.requiredHint')
    : sameVersion
      ? t('eval.submit.sameVersionHint')
      : limitInvalid
        ? t('eval.submit.limitInvalid', { max: EVAL_MAX_EXAMPLES })
        : judgeIncomplete
          ? t('eval.submit.judgeRequiredHint')
          : null

  const canShowStep2 = !!candidateVersionId
  const canShowStep3 = canShowStep2 && baseSatisfied
  const canShowStep4 = canShowStep3 && !!datasetId

  const candidateModel = modelOptions.find((m) => String((m as unknown as Record<string, unknown>).id ?? '') === candidateModelId)
  const baseModel = modelOptions.find((m) => String((m as unknown as Record<string, unknown>).id ?? '') === baseModelId)
  const selectedDataset = datasetOptions.find((d) => String((d as unknown as Record<string, unknown>).id ?? '') === datasetId)
  const candidateSummary = candidateVersionId
    ? `${candidateModel ? `${String((candidateModel as unknown as Record<string, unknown>).name ?? shortId(candidateModelId))} · ` : ''}${shortId(candidateVersionId)}`
    : undefined
  const baseSummary = baseVersionId
    ? `${baseModel ? `${String((baseModel as unknown as Record<string, unknown>).name ?? shortId(baseModelId))} · ` : ''}${shortId(baseModelId)}`
    : undefined
  const datasetSummary = datasetId
    ? `${selectedDataset ? `${String((selectedDataset as unknown as Record<string, unknown>).name ?? shortId(datasetId))} · ` : ''}${shortId(datasetId)}`
    : undefined

  const pickCandidateVersion = (id: string) => {
    setCandidateVersionId(id)
    if (id) setStep(mode === 'single' ? 3 : 2)
  }
  const switchMode = (nextMode: 'paired' | 'single') => {
    setMode(nextMode)
    if (nextMode === 'single' && step === 2) setStep(candidateVersionId ? 3 : 1)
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
    mode, switchMode,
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
