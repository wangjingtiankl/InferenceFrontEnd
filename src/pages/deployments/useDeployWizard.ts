import { useEffect, useState, useMemo } from 'react'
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
import { SK } from '@/lib/storageKeys'
import type { Model, ModelVersion } from '@/types/api'

const NO_MODELS: Model[] = []
const NO_VERSIONS: ModelVersion[] = []
import { useTranslation } from 'react-i18next'

export function useDeployWizard() {
  const { t } = useTranslation()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [searchParams] = useSearchParams()

  const [modelId, setModelId] = useState(() => searchParams.get('modelId') ?? '')
  const [versionId, setVersionId] = useState(() => searchParams.get('versionId') ?? '')
  const [name, setName] = useState('')
  const [projectId, setProjectId] = useState(() => searchParams.get('projectId') ?? '')
  const [deployErr, setDeployErr] = useState<string | null>(null)

  const [step, setStep] = useState<number>(() => {
    const qm = searchParams.get('modelId')
    const qv = searchParams.get('versionId')
    if (qv) return 3
    if (qm) return 2
    return 1
  })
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
    reservedMenuRefusal,
    reservedQuote,
    reservedSellable,
    reservedRefusal,
    reservedQuoteErr,
    reservedQuoteLoading,
  } = reserved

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
    handleReservedContinue,
    adoptAlternative: reserved.adoptAlternative,
    handleModelSelect,
    handleVersionSelect,
  }
}

export type DeployWizard = ReturnType<typeof useDeployWizard>
