import { useEffect, useState, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { formatApiError } from '@/lib/api'
import { explainError } from '@/lib/error-taxonomy'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { deploymentsKeys, createDeployment, startDeployment, fetchMeteredEligibility } from '@/lib/resources/deployments'
import { purchaseReservedDeployment, type ReservedDuration } from '@/lib/resources/reservedEndpoints'
import { fetchModels, fetchModelVersions, fetchModelVersion, modelsKeys } from '@/lib/resources/models'
import { gpuKeys, fetchGpuCatalogEntries, fetchGpuCatalogObject, type GpuCatalogEntry } from '@/lib/resources/gpu'
import { planSizing, validateOverride, fetchMonthlyQuote, type MonthlyQuote } from '@/lib/resources/sizing'
import { useToast } from '@/components/ui/toast'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { SK } from '@/lib/storageKeys'
import type { DeploymentPlan, DetectionResult, Model, ModelVersion } from '@/types/api'
import { useTranslation } from 'react-i18next'

export function useDeployWizard() {
  const { t } = useTranslation()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [searchParams] = useSearchParams()

  const [modelId, setModelId] = useState(() => searchParams.get('modelId') ?? '')
  const [versionId, setVersionId] = useState(() => searchParams.get('versionId') ?? '')
  const [gpuType, setGpuType] = useState('')
  const [gpuCount, setGpuCount] = useState(1)
  const [name, setName] = useState('')
  const [idleTimeout, setIdleTimeout] = useState(300)
  // 'reserved' is the Track B prepaid dedicated-endpoint purchase (POST
  // /deployments/reserved, ADR-0041) — duration tier picker pairs with it.
  // 'metered' is the card-hour paygo path (POST /deployments): ADR-0041 gates
  // it behind the operator roster (403 deployment-lifecycle.OPERATOR_ONLY),
  // so it is only selectable while meteredCreateAllowed — tenants land on the
  // reserved self-serve path by default.
  const [billingChoice, setBillingChoice] = useState<'metered' | 'reserved'>('reserved')
  const [reservedDuration, setReservedDuration] = useState<ReservedDuration>('week')
  // gh #199 — optional client-project attribution; '' = unattributed (field
  // omitted from the create/purchase body).
  const [projectId, setProjectId] = useState('')
  const [plan, setPlan] = useState<DeploymentPlan | null>(null)
  const [planErr, setPlanErr] = useState<string | null>(null)
  const [deployErr, setDeployErr] = useState<string | null>(null)
  const [planLoading, setPlanLoading] = useState(false)
  // Monthly-quote state (ADR-0036 — card-hour metered estimate via POST /sizing/quote).
  // The detection result is captured alongside the plan so the quote call reuses it.
  const [detection, setDetection] = useState<DetectionResult | null>(null)
  const [quoteReqs, setQuoteReqs] = useState(100000)
  const [quoteTokens, setQuoteTokens] = useState(1000)
  const [quoteConc, setQuoteConc] = useState(8)
  const [quote, setQuote] = useState<MonthlyQuote | null>(null)
  const [quoteErr, setQuoteErr] = useState<string | null>(null)
  const [quoteLoading, setQuoteLoading] = useState(false)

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

  // ADR-0041: metered (card-hour) creates are operator-roster-gated —
  // GET /deployments/metered-eligibility is the UI affordance so the wizard
  // hides the option instead of discovering deployment-lifecycle.OPERATOR_ONLY
  // at submit. Fail closed: while loading/errored, metered stays hidden.
  const meteredAllowedQ = useOrgQuery(deploymentsKeys.meteredEligibility, (orgId) => fetchMeteredEligibility(orgId))
  const meteredAllowed = meteredAllowedQ.data ?? false
  // Stale-operator safety net: if the roster flips mid-session (or the read
  // errored), pull the choice back to the tenant path.
  useEffect(() => {
    if (!meteredAllowed && billingChoice === 'metered') setBillingChoice('reserved')
  }, [meteredAllowed, billingChoice])

  const catalogQ = useOrgQuery(gpuKeys.catalog, (orgId) => fetchGpuCatalogEntries(orgId))

  const modelsQ = useOrgQuery(modelsKeys.list, (orgId) => fetchModels(orgId))

  const versionsQ = useOrgQuery(
    modelsKeys.versions(modelId),
    (orgId) => fetchModelVersions(orgId, modelId),
    { enabled: !!modelId },
  )

  const gpus: GpuCatalogEntry[] = catalogQ.data ?? []
  const effectiveGpuType = gpuType || gpus[0]?.id || ''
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
  const canShowStep4 = !!plan

  useEffect(() => {
    if (canShowStep4 && step < 4) {
      // hint auto-advance affordance; keep step at 4 if plan validated
      // do not force if user manually stayed earlier, but provide hint via UI
    }
  }, [canShowStep4, step])

  async function handlePlan() {
    if (!activeOrgId) { setPlanErr(t('deployments.error.selectOrg')); return }
    if (!modelId.trim() || !versionId.trim()) { setPlanErr(t('deployments.error.needIds')); return }
    setPlanErr(null)
    setPlanLoading(true)
    try {
      // Real sizing contract (frontend-contract.md §7.2): POST /sizing/plan takes
      // { detection, gpuCatalog } — resolve the version's cached DetectionResult
      // and the org's GPU catalog first (mock used to accept bare ids).
      const [version, gpuCatalog] = await Promise.all([
        fetchModelVersion(activeOrgId, modelId, versionId),
        fetchGpuCatalogObject(activeOrgId),
      ])
      const detection = version?.detectionResult ?? null
      if (!detection) throw new Error(t('deployments.error.noDetection'))
      if (!gpuCatalog) throw new Error(t('deployments.error.noCatalog'))
      // {plan: {...}} → peeler's 'plan' exception returns the plan object directly.
      const planObj = await planSizing(activeOrgId, { detection, gpuCatalog })
      setPlan(planObj)
      setDetection(detection)
      setQuote(null)
      setQuoteErr(null)
      if (planObj?.gpuType) setGpuType(planObj.gpuType)
      if (planObj?.gpuCount) setGpuCount(planObj.gpuCount)
      toast({ variant: 'success', title: t('deployments.toast.sizingReadyTitle'), description: `${planObj.gpuType}×${planObj.gpuCount}` })
      setStep(4)
      // hint scroll to step 4
      setTimeout(() => {
        document.getElementById('deploy-step-4')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
      }, 80)
    } catch (e) {
      const msg = formatApiError(e, t('deployments.error.planFailed'))
      setPlanErr(msg)
      toast({ variant: 'error', title: t('deployments.toast.sizingFailedTitle'), description: msg })
    } finally {
      setPlanLoading(false)
    }
  }

  async function handleQuote() {
    if (!activeOrgId) { setQuoteErr(t('deployments.error.selectOrg')); return }
    if (!detection) { setQuoteErr(t('deployments.error.needPlan')); return }
    setQuoteErr(null)
    setQuoteLoading(true)
    try {
      const q = await fetchMonthlyQuote(activeOrgId, {
        detection,
        volume: {
          requestsPerMonth: quoteReqs,
          avgTokensPerRequest: quoteTokens,
          peakConcurrency: quoteConc,
          idleTimeoutSeconds: idleTimeout,
        },
      })
      setQuote(q)
    } catch (e) {
      setQuoteErr(formatApiError(e, t('deployments.error.quoteFailed')))
    } finally {
      setQuoteLoading(false)
    }
  }

  const create = useOrgMutation(
    async (orgId) => {
      if (!modelId.trim() || !versionId.trim()) throw new Error(t('deployments.error.needIds'))
      if (!plan) throw new Error(t('deployments.error.needPlan'))
      // Real backend requires the full plan (vramBreakdown + runtimeConfig);
      // a bare {gpuType, gpuCount} body is a 400. Manual GPU overrides must go
      // through /sizing/validate-override first — do that here whenever the
      // selection diverges from the validated plan (type OR card count, so the
      // multi-GPU stepper's choice reaches the purchase body, ADR-0045).
      let effectivePlan = plan
      if (gpuType && (gpuType !== plan.gpuType || gpuCount !== plan.gpuCount)) {
        const [version, gpuCatalog] = await Promise.all([
          fetchModelVersion(orgId, modelId, versionId),
          fetchGpuCatalogObject(orgId),
        ])
        const detection = version?.detectionResult ?? null
        if (!detection) throw new Error(t('deployments.error.noDetection'))
        if (!gpuCatalog) throw new Error(t('deployments.error.noCatalog'))
        // {result: {...}} → peeler's 'result' exception returns the result object.
        const result = await validateOverride(orgId, {
          detection,
          gpuCatalog,
          overrides: { gpuType, gpuCount },
        })
        if (!result.valid || !result.plan) {
          throw new Error(`${result.code ?? 'gpu-sizing.INSUFFICIENT_VRAM'}${Array.isArray(result.suggestions) && result.suggestions.length ? ` — ${result.suggestions.join('; ')}` : ''}`)
        }
        effectivePlan = result.plan
      }
      if (billingChoice === 'reserved') {
        // Track B: prepaid dedicated endpoint — the wallet is debited
        // up-front inside the call; cold start/upload/storage are inside the
        // tier price (idle scale-down does not apply, keepWarm).
        const purchase = await purchaseReservedDeployment(orgId, {
          modelId: modelId.trim(),
          versionId: versionId.trim(),
          name: name.trim() || `dep-${Date.now()}`,
          plan: effectivePlan,
          duration: reservedDuration,
          ...(projectId ? { projectId } : {}),
        })
        if (purchase.deployment?.id && purchase.deployment.state === 'creating') {
          await startDeployment(orgId, purchase.deployment.id)
        }
        return purchase.deployment
      }
      const deployment = await createDeployment(orgId, {
        modelId: modelId.trim(),
        versionId: versionId.trim(),
        name: name.trim() || `dep-${Date.now()}`,
        plan: effectivePlan,
        idleTimeoutSeconds: idleTimeout,
        ...(projectId ? { projectId } : {}),
      })
      // Bring-up is explicit on the real backend: POST only creates the row in
      // `creating`; PATCH {action:'start'} drives provisioning→loading→ready.
      if (deployment?.id) {
        await startDeployment(orgId, deployment.id)
      }
      return deployment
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
    setPlan(null)
    setVersionFilter('')
    setPlanErr(null)
    if (id) setStep(2)
    else setStep(1)
  }

  function handleVersionSelect(id: string) {
    setVersionId(id)
    setPlan(null)
    setPlanErr(null)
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
    gpuType,
    setGpuType,
    gpuCount,
    setGpuCount,
    name,
    setName,
    idleTimeout,
    setIdleTimeout,
    billingChoice,
    setBillingChoice,
    meteredAllowed,
    reservedDuration,
    setReservedDuration,
    projectId,
    setProjectId,
    plan,
    setPlan,
    planErr,
    deployErr,
    planLoading,
    quoteReqs,
    setQuoteReqs,
    quoteTokens,
    setQuoteTokens,
    quoteConc,
    setQuoteConc,
    quote,
    quoteErr,
    quoteLoading,
    versionFilter,
    setVersionFilter,
    glossaryOpen,
    setGlossaryOpen,
    catalogQ,
    modelsQ,
    versionsQ,
    gpus,
    effectiveGpuType,
    models,
    versions,
    availableVersions,
    selectedModel,
    filteredAvailableVersions,
    canShowStep2,
    canShowStep3,
    canShowStep4,
    create,
    handlePlan,
    handleQuote,
    handleModelSelect,
    handleVersionSelect,
  }
}

export type DeployWizard = ReturnType<typeof useDeployWizard>
