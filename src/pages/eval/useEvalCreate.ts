import { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { formatApiError } from '@/lib/api'
import { explainQuoteError } from '@/lib/error-taxonomy'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { evalsKeys, createEvalRun, fetchEvalQuote, fetchEvalTiers, type EvalQuoteInput } from '@/lib/resources/evals'
import { fetchDatasets, datasetsKeys } from '@/lib/resources/datasets'
import { fetchModels, fetchModelVersions, modelsKeys } from '@/lib/resources/models'
import { fetchProjects, projectsKeys } from '@/lib/resources/projects'
import { shortId } from '@/lib/unwrap'
import { formatJsonCompact } from '@/lib/format'
import { useVersionModelDisplay } from '@/lib/modelDisplay'
import { fetchTrainingJobs, trainingKeys } from '@/lib/resources/training'
import { trainingDatasets } from './lineage'
import { useToast } from '@/components/ui/toast'
import type { EvalRun, ModelVersion } from '@/types/api'

export const EVAL_MAX_EXAMPLES = 200

export function useEvalCreate(previous?: EvalRun) {
  const { t } = useTranslation()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const [mode, setMode] = useState<'paired' | 'single'>(previous?.mode ?? 'paired')
  const [candidateModelId, setCandidateModelId] = useState('')
  const [candidateVersionId, setCandidateVersionId] = useState(previous?.candidateVersionId ?? '')
  const [baseModelId, setBaseModelId] = useState('')
  const [baseVersionId, setBaseVersionId] = useState(previous?.baseVersionId ?? '')
  const [datasetId, setDatasetId] = useState(previous?.datasetId ?? '')
  const prior = previous?.scorer
  const [scorerType, setScorerType] = useState<EvalRun['scorer']['type']>(() => {
    const s = searchParams.get('scorer')
    return prior?.type ?? (s === 'exact_match' || s === 'contains' || s === 'judge' ? s : 'contains')
  })
  const [caseSensitive, setCaseSensitive] = useState(prior && prior.type !== 'judge' ? prior.caseSensitive : false)
  const [trimWhitespace, setTrimWhitespace] = useState(prior && prior.type !== 'judge' ? prior.trimWhitespace : true)
  const [judgeModelId, setJudgeModelId] = useState('')
  const [judgeVersionId, setJudgeVersionId] = useState(prior?.type === 'judge' ? prior.judgeVersionId ?? '' : '')
  const [rubric, setRubric] = useState(prior?.type === 'judge' ? prior.rubric ?? '' : '')
  const [limit, setLimit] = useState(previous?.examplesCount ? String(previous.examplesCount) : '')
  const [pricingTierId, setPricingTierId] = useState(previous?.resolutionTierId ?? '')
  const [datasetSearch, setDatasetSearch] = useState('')
  const [confirmation, setConfirmation] = useState<string | null>(null)
  const [projectId, setProjectId] = useState(() => previous?.projectId ?? searchParams.get('projectId') ?? '')
  const [err, setErr] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(
    () => !!(searchParams.get('candidateVersionId') || searchParams.get('baseVersionId') || searchParams.get('datasetId') || searchParams.get('new')),
  )
  const [step, setStep] = useState<number>(() => {
    if (previous) return 4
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
    if (searchParams.has('retry')) return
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

  const projectsQ = useOrgQuery(projectsKeys.list, (orgId) => fetchProjects(orgId))
  useEffect(() => {
    if (projectsQ.isSuccess && projectId && !projectsQ.data.some((p) => p.id === projectId)) {
      // oxlint-disable-next-line react/set-state-in-effect -- dropping a project outside the active org
      setProjectId('')
    }
  }, [projectsQ.isSuccess, projectsQ.data, projectId])

  const prevOrgRef = useRef<string | null>(activeOrgId)
  useEffect(() => {
    if (prevOrgRef.current !== null && prevOrgRef.current !== activeOrgId) {
      prevOrgRef.current = activeOrgId
      // oxlint-disable-next-line react/set-state-in-effect -- org switch invalidates org-scoped selections
      setCandidateModelId('')
      setCandidateVersionId('')
      setBaseModelId('')
      setBaseVersionId('')
      setDatasetId('')
      setProjectId('')
      setJudgeModelId('')
      setJudgeVersionId('')
      setRubric('')
      setPricingTierId('')
      setStep(1)
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        next.delete('candidateVersionId')
        next.delete('baseVersionId')
        next.delete('datasetId')
        next.delete('projectId')
        return next
      }, { replace: true })
    } else if (prevOrgRef.current === null) {
      prevOrgRef.current = activeOrgId
    }
  }, [activeOrgId, setSearchParams])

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

  const buildRunPayload = useCallback((tierId: string): Record<string, unknown> => {
    const parsedLimit = Number(limit)
    return {
      mode,
      candidateVersionId,
      ...(mode === 'paired' ? { baseVersionId } : {}),
      datasetId,
      scorer:
        scorerType === 'judge'
          ? { type: 'judge', judgeVersionId, rubric }
          : { type: scorerType, caseSensitive, trimWhitespace },
      ...(Number.isFinite(parsedLimit) && parsedLimit > 0 ? { limit: Math.floor(parsedLimit) } : {}),
      ...(tierId ? { resolutionTierId: tierId } : {}),
      ...(projectId ? { projectId } : {}),
    }
  }, [mode, candidateVersionId, baseVersionId, datasetId, scorerType, judgeVersionId, rubric, caseSensitive, trimWhitespace, limit, projectId])

  const submit = useOrgMutation(
    (orgId) => createEvalRun(orgId, buildRunPayload(pricingTierId)),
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
  const displays = useVersionModelDisplay([candidateVersionId, mode === 'paired' ? baseVersionId : null])
  const training = useOrgQuery(trainingKeys.jobs, id => fetchTrainingJobs(id), { enabled: formOpen && !!candidateVersionId })
  const used = useMemo(() => trainingDatasets(training.data?.jobs, candidateVersionId, mode === 'paired' ? baseVersionId : null),
    [training.data, candidateVersionId, baseVersionId, mode])
  const overlap = used.has(datasetId)
  const overlapState: 'overlap' | 'independent' | 'unknown' =
    overlap ? 'overlap'
    : training.isLoading || training.isError || !training.data ? 'unknown'
    : 'independent'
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

  const tiersQ = useOrgQuery(evalsKeys.tiers, (orgId) => fetchEvalTiers(orgId))
  const tiers = tiersQ.data ?? []
  const modeTiers = tiers.filter((tier) => tier.mode === mode)
  const selectedTier = tiers.find((tier) => tier.id === pricingTierId) ?? null

  const sameVersion = mode === 'paired' && !!candidateVersionId && candidateVersionId === baseVersionId
  const parsedLimit = Number(limit)
  const limitInvalid = limit !== '' && (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > EVAL_MAX_EXAMPLES)
  const judgeIncomplete = scorerType === 'judge' && (!judgeVersionId || rubric.trim() === '')
  const baseSatisfied = mode === 'single' || !!baseVersionId
  const selectedDatasetRows = datasetId
    ? (datasetOptions.find((d) => String((d as unknown as Record<string, unknown>).id ?? '') === datasetId) as unknown as { rowCount?: unknown } | undefined)?.rowCount
    : undefined
  const datasetRowCount = typeof selectedDatasetRows === 'number' && Number.isFinite(selectedDatasetRows) ? selectedDatasetRows : null
  const cappedExamples = limit !== '' && Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.floor(parsedLimit) : null
  const effectiveExamples = cappedExamples !== null && datasetRowCount !== null
    ? Math.min(cappedExamples, datasetRowCount)
    : cappedExamples ?? datasetRowCount
  const tierTooFew = !!selectedTier && effectiveExamples !== null && effectiveExamples < selectedTier.examplesCount
  const tierTooFewText = tierTooFew && selectedTier
    ? cappedExamples !== null && cappedExamples < selectedTier.examplesCount
      ? t('eval.submit.tierTooFew', { count: selectedTier.examplesCount })
      : t('eval.submit.tierTooFewDataset', { have: datasetRowCount ?? effectiveExamples, count: selectedTier.examplesCount })
    : null

  const available = jsonlDatasets.some(d => d.id === datasetId)
  const invalidDataset = !!datasetId && datasetsQ.isSuccess && !available
  const invalidTier = !!pricingTierId && tiersQ.isSuccess && selectedTier?.mode !== mode
  const quoteInput = useMemo<EvalQuoteInput | null>(() => {
    if (!formOpen || !available || !pricingTierId || selectedTier?.mode !== mode) return null
    if (!candidateVersionId || !datasetId || sameVersion || limitInvalid || judgeIncomplete || tierTooFew) return null
    if (mode === 'paired' && !baseVersionId) return null
    const { projectId: _projectId, ...rest } = buildRunPayload(pricingTierId)
    void _projectId
    return rest as EvalQuoteInput
  }, [formOpen, available, buildRunPayload, pricingTierId, selectedTier, candidateVersionId, baseVersionId, datasetId, mode, sameVersion, limitInvalid, judgeIncomplete, tierTooFew])

  const quoteQ = useOrgQuery(
    evalsKeys.quote(quoteInput),
    (orgId) => {
      if (!quoteInput) throw new Error('eval quote inputs incomplete')
      return fetchEvalQuote(orgId, quoteInput)
    },
    { enabled: quoteInput !== null },
  )

  const canSubmit = !!candidateVersionId && baseSatisfied && available && !training.isLoading && !sameVersion && !limitInvalid && !judgeIncomplete && !submit.isPending && !tierTooFew && (!pricingTierId || (selectedTier?.mode === mode && quoteQ.isSuccess && !!quoteQ.data && !quoteQ.isFetching))
  const submitBlockReason = invalidDataset ? t('studio.invalidDataset') : invalidTier ? t('studio.invalidTier') : training.isLoading ? t('common.loading') : !candidateVersionId || !baseSatisfied || !available
    ? t('eval.submit.requiredHint')
    : sameVersion
      ? t('eval.submit.sameVersionHint')
      : limitInvalid
        ? t('eval.submit.limitInvalid', { max: EVAL_MAX_EXAMPLES })
        : judgeIncomplete
          ? t('eval.submit.judgeRequiredHint')
          : tierTooFewText
            ? tierTooFewText
            : pricingTierId && quoteQ.isLoading
              ? t('eval.submit.quoteLoading')
              : pricingTierId && quoteQ.isError
                ? explainQuoteError(quoteQ.error, 'eval', t, 'eval.submit.quoteFailedGeneric')
                : pricingTierId && !quoteQ.data
                  ? t('eval.submit.quoteRequiredHint')
                  : null

  const canShowStep2 = !!candidateVersionId
  const canShowStep3 = canShowStep2 && baseSatisfied
  const canShowStep4 = canShowStep3 && !!datasetId

  const candidateSummary = displays.get(candidateVersionId) ?? (candidateVersionId || undefined)
  const baseSummary = displays.get(baseVersionId) ?? (baseVersionId || undefined)
  const selectedDataset = datasetOptions.find(d => d.id === datasetId)
  const datasetSummary = datasetId
    ? `${selectedDataset ? `${String((selectedDataset as unknown as Record<string, unknown>).name ?? shortId(datasetId))} · ` : ''}${shortId(datasetId)}`
    : undefined

  const pickCandidateVersion = (id: string) => {
    setCandidateVersionId(id)
    if (id) setStep(mode === 'single' ? 3 : 2)
  }
  const switchMode = (nextMode: 'paired' | 'single') => {
    setMode(nextMode)
    setPricingTierId('')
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

  const identity = canSubmit && formOpen ? formatJsonCompact([activeOrgId, buildRunPayload(pricingTierId), quoteQ.data?.priceCents, quoteQ.data?.chargedOn, overlapState]) : null
  if (confirmation !== null && confirmation !== identity) setConfirmation(null)
  const prepare = () => setConfirmation(identity)
  const confirm = () => {
    if (identity && identity === confirmation) {
      setConfirmation(null)
      submit.mutate()
    }
  }
  const handleCardKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) {
      e.preventDefault()
      prepare()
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
    pricingTierId, setPricingTierId,
    datasetSearch, setDatasetSearch,
    projectId, setProjectId,
    err, setErr, formOpen, setFormOpen, openForm, step, setStep,
    datasetsQ, modelsQ, candidateVersionsQ, baseVersionsQ, judgeVersionsQ,
    submit, tiersQ, modeTiers, selectedTier, tierTooFew, tierTooFewText, quoteQ,
    datasetOptions, modelOptions, jsonlDatasets,
    candidateVersionOptions, baseVersionOptions, judgeVersionOptions,
    filteredDatasets, sameVersion, limitInvalid, canSubmit, submitBlockReason,
    canShowStep2, canShowStep3, canShowStep4,
    candidateSummary, baseSummary, datasetSummary,
    pickCandidateVersion, pickBaseVersion, pickDataset,
    handleCardKeyDown, used, overlap, overlapState, prepare, confirm, confirming: !!confirmation && confirmation === identity,
    dismiss: () => setConfirmation(null),
  }
}

export type EvalCreate = ReturnType<typeof useEvalCreate>
