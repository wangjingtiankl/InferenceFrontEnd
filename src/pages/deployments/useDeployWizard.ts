import { useEffect, useRef, useState, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { explainError } from '@/lib/error-taxonomy'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { deploymentsKeys } from '@/lib/resources/deployments'
import {
  purchaseReservedDeployment,
} from '@/lib/resources/reservedEndpoints'
import { useReservedPath } from './useReservedPath'
import { fetchModels, fetchModelVersions, modelsKeys } from '@/lib/resources/models'
import { useModelIdByVersion } from '@/lib/useModelIdByVersion'
import { useToast } from '@/components/ui/toast'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { readBooleanPreference, writeBooleanPreference } from '@/lib/preferences'
import { SK, deployDraftKey } from '@/lib/storageKeys'
import type { Model, ModelVersion } from '@/types/api'

const NO_MODELS: Model[] = []
const NO_VERSIONS: ModelVersion[] = []

type DeployDraft = {
  modelId: string
  versionId: string
  name: string
  projectId: string
  duration: string
  speedTps: number
  contextLength: number
  speedRtf: number
  concurrency: number
}

function readDeployDraft(orgId: string | null): DeployDraft | null {
  if (!orgId) return null
  try {
    const raw = sessionStorage.getItem(deployDraftKey(orgId))
    if (!raw) return null
    const parsed = new URLSearchParams(raw)
    return {
      modelId: parsed.get('modelId') ?? '',
      versionId: parsed.get('versionId') ?? '',
      name: parsed.get('name') ?? '',
      projectId: parsed.get('projectId') ?? '',
      duration: parsed.get('duration') ?? '',
      speedTps: Number(parsed.get('speedTps') ?? 0) || 0,
      contextLength: Number(parsed.get('contextLength') ?? 0) || 0,
      speedRtf: Number(parsed.get('speedRtf') ?? 0) || 0,
      concurrency: Number(parsed.get('concurrency') ?? 0) || 0,
    }
  } catch {
    return null
  }
}

function writeDeployDraft(orgId: string, value: DeployDraft): void {
  const params = new URLSearchParams({
    modelId: value.modelId,
    versionId: value.versionId,
    name: value.name,
    projectId: value.projectId,
    duration: value.duration,
    speedTps: String(value.speedTps),
    contextLength: String(value.contextLength),
    speedRtf: String(value.speedRtf),
    concurrency: String(value.concurrency),
  })
  sessionStorage.setItem(deployDraftKey(orgId), params.toString())
}
import { useTranslation } from 'react-i18next'

export function useDeployWizard() {
  const { t } = useTranslation()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [searchParams] = useSearchParams()

  const draft = readDeployDraft(activeOrgId)
  const urlModelId = searchParams.get('modelId')
  const urlVersionId = searchParams.get('versionId')
  const initialVersionId = urlVersionId ?? (urlModelId ? '' : (draft?.versionId ?? ''))
  const initialModelId =
    urlModelId ?? (urlVersionId && draft?.versionId === urlVersionId ? (draft?.modelId ?? '') : (urlVersionId ? '' : (draft?.modelId ?? '')))
  const draftMatchesSelection = !!draft && !!initialVersionId && draft.versionId === initialVersionId
  const [modelId, setModelId] = useState(() => initialModelId)
  const [versionId, setVersionId] = useState(() => initialVersionId)
  const [name, setName] = useState(() => (draftMatchesSelection || (!urlModelId && !urlVersionId) ? (draft?.name ?? '') : ''))
  const [projectId, setProjectId] = useState(() =>
    searchParams.get('projectId') ?? (draftMatchesSelection || (!urlModelId && !urlVersionId) ? (draft?.projectId ?? '') : ''),
  )
  const [deployErr, setDeployErr] = useState<string | null>(null)

  const [step, setStep] = useState<number>(() => {
    if (initialVersionId) return 3
    if (initialModelId) return 2
    return 1
  })
  const [draftSpecsRestored, setDraftSpecsRestored] = useState(false)
  const [expertMode, setExpertMode] = useState<boolean>(() => readBooleanPreference(SK.deployExpert, false))
  const [versionFilter, setVersionFilter] = useState('')
  const [glossaryOpen, setGlossaryOpen] = useState(false)

  useEffect(() => {
    writeBooleanPreference(SK.deployExpert, expertMode)
  }, [expertMode])

  useEffect(() => {
    const qm = searchParams.get('modelId')
    const qv = searchParams.get('versionId')
    const qp = searchParams.get('projectId')
    // oxlint-disable-next-line react/set-state-in-effect -- the URL is an external system; an effect is the documented way to sync it
    if (qm) setModelId(qm)
    if (qv) setVersionId(qv)
    if (qp) setProjectId(qp)
    if (qv) setStep((s) => (s < 3 ? 3 : s))
    else if (qm) setStep((s) => (s < 2 ? 2 : s))
  }, [searchParams])

  const reserved = useReservedPath({
    modelId,
    versionId,
    t,
    setModelId,
    setVersionId,
  })
  const {
    reservedDuration,
    setReservedDuration,
    reservedArm,
    reservedSpeedTps,
    setReservedSpeedTps,
    reservedContextLength,
    setReservedContextLength,
    reservedSpeedRtf,
    setReservedSpeedRtf,
    reservedConcurrency,
    setReservedConcurrency,
    reservedMenu,
    reservedMenuLoading,
    reservedMenuError,
    reservedMenuRetry,
    reservedMenuRefusal,
    reservedQuote,
    reservedSellable,
    reservedRefusal,
    reservedQuoteErr,
    reservedQuoteLoading,
  } = reserved

  if (!draftSpecsRestored && draft && activeOrgId && draftMatchesSelection) {
    setDraftSpecsRestored(true)
    if (draft.duration === 'day' || draft.duration === 'week' || draft.duration === 'month' || draft.duration === 'quarter') {
      setReservedDuration(draft.duration)
    }
    if (draft.speedRtf > 0 && draft.speedTps === 0) {
      setReservedSpeedRtf(draft.speedRtf)
    } else if (draft.speedTps > 0) {
      setReservedSpeedTps(draft.speedTps)
      if (draft.contextLength > 0) setReservedContextLength(draft.contextLength)
    }
    if (draft.concurrency > 0) setReservedConcurrency(draft.concurrency)
  }

  useEffect(() => {
    if (!activeOrgId) return
    const key = deployDraftKey(activeOrgId)
    try {
      if (!modelId && !versionId && !name.trim()) {
        sessionStorage.removeItem(key)
        return
      }
      const value: DeployDraft = {
        modelId,
        versionId,
        name,
        projectId,
        duration: reservedDuration,
        speedTps: reservedSpeedTps,
        contextLength: reservedContextLength,
        speedRtf: reservedSpeedRtf,
        concurrency: reservedConcurrency,
      }
      writeDeployDraft(activeOrgId, value)
    } catch {
    }
  }, [activeOrgId, modelId, versionId, name, projectId, reservedDuration, reservedSpeedTps, reservedContextLength, reservedSpeedRtf, reservedConcurrency])

  const modelsQ = useOrgQuery(modelsKeys.list, (orgId) => fetchModels(orgId))

  const versionsQ = useOrgQuery(
    modelsKeys.versions(modelId),
    (orgId) => fetchModelVersions(orgId, modelId),
    { enabled: !!modelId },
  )

  const models: Model[] = modelsQ.data?.models ?? NO_MODELS
  const versions: ModelVersion[] = versionsQ.data ?? NO_VERSIONS
  const availableVersions = versions.filter((v) => v.lifecycleState === 'available' || !v.lifecycleState)

  const selectedModel = useMemo(() => {
    if (!modelId) return null
    return (models as unknown as Array<Record<string, unknown>>).find((m) => String(m.id) === modelId) ?? null
  }, [models, modelId])

  const filteredAvailableVersions = useMemo(() => {
    const q = versionFilter.trim().toLowerCase()
    if (!q) return availableVersions
    return availableVersions.filter((v) => {
      const vr = v as unknown as Record<string, unknown>
      const id = String(vr.id ?? '').toLowerCase()
      const tag = String(vr.tag ?? '').toLowerCase()
      return id.includes(q) || tag.includes(q)
    })
  }, [availableVersions, versionFilter])

  const resolvedModelId = useModelIdByVersion(versionId, !!versionId.trim() && !modelId.trim())
  const [resolvedFor, setResolvedFor] = useState<string | null>(null)
  if (resolvedModelId && !modelId.trim() && resolvedFor !== resolvedModelId) {
    setResolvedFor(resolvedModelId)
    setModelId(resolvedModelId)
    setStep((s) => (s < 3 ? 3 : s))
  }

  const canShowStep2 = !!modelId.trim() && !!versionsQ.data
  const canShowStep3 = !!modelId.trim() && !!versionId.trim()
  const canShowStep4 = !!reservedSellable

  const submitLockRef = useRef(false)
  function submitDeploy() {
    if (submitLockRef.current) return
    submitLockRef.current = true
    create.mutate(undefined, {
      onSettled: () => {
        submitLockRef.current = false
      },
    })
  }

  function handleReservedContinue() {
    if (!reservedSellable) return
    setStep(4)
    setTimeout(() => {
      document.getElementById('deploy-step-4')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
    }, 80)
  }

  const create = useOrgMutation(
    async (orgId) => {
      if (!modelId.trim() || !versionId.trim()) throw new Error(t('deployments.error.needIds'))
      const sellable = reservedSellable
      if (!sellable) throw new Error(t('deployments.error.needQuote'))
      const purchase = await purchaseReservedDeployment(orgId, {
        handle: sellable.handle,
        duration: reservedDuration,
        name: name.trim() || `dep-${Date.now()}`,
        ...(projectId ? { projectId } : {}),
      })
      return purchase.deployment
    },
    {
      onSuccess: () => {
        if (activeOrgId) {
          try {
            sessionStorage.removeItem(deployDraftKey(activeOrgId))
          } catch {
          }
        }
        setDeployErr(null)
        void qc.invalidateQueries({ queryKey: deploymentsKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('deployments.toast.deployCreatedTitle'), description: t('deployments.toast.deployCreatedDesc') })
      },
      onError: (e: unknown) => {
        const msg = explainError(e, { scope: 'deployments', fallback: t('deployments.error.deployFailed'), t }).message
        setDeployErr(msg)
        toast({ variant: 'error', title: t('deployments.toast.deployFailedTitle'), description: msg })
      },
    },
  )

  function handleModelSelect(id: string) {
    setModelId(id)
    setVersionId('')
    setVersionFilter('')
    if (id) setStep(2)
    else setStep(1)
  }

  function handleVersionSelect(id: string) {
    setVersionId(id)
    if (id) setStep(3)
  }

  return {
    step,
    setStep,
    expertMode,
    setExpertMode,
    modelId,
    setModelId,
    versionId,
    setVersionId,
    name,
    setName,
    reservedDuration,
    setReservedDuration,
    reservedArm,
    reservedSpeedTps,
    setReservedSpeedTps,
    reservedContextLength,
    setReservedContextLength,
    reservedSpeedRtf,
    setReservedSpeedRtf,
    reservedConcurrency,
    setReservedConcurrency,
    reservedMenu,
    reservedMenuLoading,
    reservedMenuError,
    reservedMenuRetry,
    reservedMenuRefusal,
    reservedQuote,
    reservedSellable,
    reservedRefusal,
    reservedQuoteErr,
    reservedQuoteLoading,
    projectId,
    setProjectId,
    deployErr,
    versionFilter,
    setVersionFilter,
    glossaryOpen,
    setGlossaryOpen,
    modelsQ,
    versionsQ,
    models,
    versions,
    availableVersions,
    selectedModel,
    filteredAvailableVersions,
    canShowStep2,
    canShowStep3,
    canShowStep4,
    create,
    submitDeploy,
    handleReservedContinue,
    adoptAlternative: reserved.adoptAlternative,
    handleModelSelect,
    handleVersionSelect,
  }
}

export type DeployWizard = ReturnType<typeof useDeployWizard>
