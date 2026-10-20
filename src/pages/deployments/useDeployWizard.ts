// useDeployWizard — the deploy wizard's step machine (ADR-0052).
//
// The wizard is RESERVED-ONLY: the buyer declares four usage numbers, the
// platform quotes them and prices four all-inclusive windows, and the
// purchase carries the quote's opaque HANDLE. There is no machine to pick,
// no card to count and no plan to validate — the console never enters
// sizing, so it calls none of the retired metered sizing routes.
//
// 付款即启动 (map #50 / #48): the purchase IS the bring-up. The backend
// starts the deployment inside the reserved purchase, so the console issues
// exactly ONE request — there is no second PATCH {action:'start'}.
import { useEffect, useState, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { explainError } from '@/lib/error-taxonomy'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { deploymentsKeys } from '@/lib/resources/deployments'
import {
  purchaseReservedDeployment,
  type ReservedAlternative,
} from '@/lib/resources/reservedEndpoints'
import { useReservedQuote } from './useReservedQuote'
import { fetchModels, fetchModelVersions, modelsKeys } from '@/lib/resources/models'
import { useToast } from '@/components/ui/toast'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { SK } from '@/lib/storageKeys'
import type { Model, ModelVersion } from '@/types/api'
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
  // gh #199 — optional client-project attribution; '' = unattributed (field
  // omitted from the purchase body).
  const [projectId, setProjectId] = useState('')
  const [deployErr, setDeployErr] = useState<string | null>(null)

  const [step, setStep] = useState<number>(() => {
    const qm = searchParams.get('modelId')
    const qv = searchParams.get('versionId')
    if (qm && qv) return 3
    if (qm) return 2
    return 1
  })
  const [expertMode, setExpertMode] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' ? localStorage.getItem(SK.deployExpert) === 'true' : false
    } catch {
      return false
    }
  })
  const [versionFilter, setVersionFilter] = useState('')
  const [glossaryOpen, setGlossaryOpen] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(SK.deployExpert, String(expertMode))
    } catch {
      // ignore
    }
  }, [expertMode])

  useEffect(() => {
    const qm = searchParams.get('modelId')
    const qv = searchParams.get('versionId')
    if (qm) setModelId(qm)
    if (qv) setVersionId(qv)
    if (qm && qv) setStep((s) => (s < 3 ? 3 : s))
    else if (qm) setStep((s) => (s < 2 ? 2 : s))
  }, [searchParams])

  // The RESERVED path lives in its own hook (ADR-0052): the declaration, the
  // quote and the counterfactuals are one concern, and the wizard keeps the
  // step machine.
  const reserved = useReservedQuote({
    orgId: activeOrgId,
    modelId,
    versionId,
    t,
    setModelId,
    setVersionId,
  })
  const {
    reservedDuration,
    setReservedDuration,
    reservedSpeedTps,
    setReservedSpeedTps,
    reservedContextLength,
    setReservedContextLength,
    reservedConcurrency,
    setReservedConcurrency,
    reservedQuote,
    reservedSellable,
    reservedRefusal,
    reservedQuoteErr,
    reservedQuoteLoading,
    invalidateReservedQuote,
  } = reserved

  const modelsQ = useOrgQuery(modelsKeys.list, (orgId) => fetchModels(orgId))

  const versionsQ = useOrgQuery(
    modelsKeys.versions(modelId),
    (orgId) => fetchModelVersions(orgId, modelId),
    { enabled: !!modelId },
  )

  const models: Model[] = modelsQ.data?.models ?? []
  const versions: ModelVersion[] = versionsQ.data ?? []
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

  const canShowStep2 = !!modelId.trim() && !!versionsQ.data
  const canShowStep3 = !!modelId.trim() && !!versionId.trim()
  // A refusal is not a quote you can buy: only a SELLABLE quote opens the
  // purchase step. There is no second path to unlock.
  const canShowStep4 = !!reservedSellable

  /**
   * ADR-0052 decision 1: declare usage, get the four tiers. The quote is
   * requested by the reserved hook; the wizard only reacts to the answer —
   * a SELLABLE quote opens the purchase step, a refusal keeps the buyer on
   * the declaration step (there is nothing to buy yet, and the
   * counterfactuals that would sell live there).
   */
  async function handleReservedQuote() {
    const quote = await reserved.requestReservedQuote()
    if (!quote?.sellable) return
    setStep(4)
    setTimeout(() => {
      document.getElementById('deploy-step-4')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
    }, 80)
  }

  /**
   * Adopt a counterfactual (ADR-0052): the alternative's params REPLACE the
   * whole declaration and the quote is re-solved against them.
   */
  async function adoptAlternative(alternative: ReservedAlternative) {
    const quote = await reserved.adoptAlternative(alternative)
    if (!quote?.sellable) return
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
      // Track B: prepaid dedicated endpoint — the wallet is debited
      // up-front inside the call; cold start/upload/storage are inside the
      // tier price (idle scale-down does not apply, keepWarm).
      // ADR-0052 decision 2: the body carries the HANDLE, never a plan.
      // The arrangement was chosen and frozen server-side at quote time;
      // the client has no machine fact to send even if it wanted one, and
      // no idempotency key either — the handle IS the key, so a replay of
      // the same body returns the original deployment without a second
      // debit.
      //
      // 付款即启动: the purchase STARTS the endpoint — the deployment comes
      // back already bringing up. There is no second PATCH {action:'start'}.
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
        // deployments scope maps a stale-session deployment-lifecycle.OPERATOR_ONLY
        // to guidance copy; every other code keeps formatApiError rendering.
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
    // A quote names one model AND one version. Changing either makes the
    // handle stale, so it goes with the declaration.
    invalidateReservedQuote()
    if (id) setStep(2)
    else setStep(1)
  }

  function handleVersionSelect(id: string) {
    setVersionId(id)
    invalidateReservedQuote()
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
    reservedSpeedTps,
    setReservedSpeedTps,
    reservedContextLength,
    setReservedContextLength,
    reservedConcurrency,
    setReservedConcurrency,
    reservedQuote,
    reservedSellable,
    reservedRefusal,
    reservedQuoteErr,
    reservedQuoteLoading,
    invalidateReservedQuote,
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
    handleReservedQuote,
    adoptAlternative,
    handleModelSelect,
    handleVersionSelect,
  }
}

export type DeployWizard = ReturnType<typeof useDeployWizard>
