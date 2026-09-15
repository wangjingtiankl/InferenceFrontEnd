import { useEffect, useState, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { shortId } from '@/lib/unwrap'
import { fetchDeployments, deploymentsKeys, createDeployment, startDeployment } from '@/lib/resources/deployments'
import { fetchModels, fetchModelVersions, fetchModelVersion, modelsKeys } from '@/lib/resources/models'
import { gpuKeys, fetchGpuCatalogEntries, fetchGpuCatalogObject, type GpuCatalogEntry } from '@/lib/resources/gpu'
import { planSizing, validateOverride, fetchMonthlyQuote, type MonthlyQuote } from '@/lib/resources/sizing'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { useToast } from '@/components/ui/toast'
import { ListRow, ListSkeleton, ListEmpty, ListError } from '@/components/ui/list-row'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { PageHeader } from '@/components/PageHeader'
import { BlueprintGrid } from '@/components/blueprint/BlueprintGrid'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import { GpuSelectCards } from '@/components/GpuSelectCards'
import type { Deployment, DeploymentPlan, DetectionResult, Model, ModelVersion } from '@/types/api'
import { DEPLOYMENT_AUX_STATES, DEPLOYMENT_IDLE_BRANCH, DEPLOYMENT_MAIN_FLOW, isDeploymentPollable } from '@/lib/states'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatPrice } from '@/lib/format'

export function Deployments() {
  const { t } = useTranslation()
  const { locale } = useLocale()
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
  const [plan, setPlan] = useState<DeploymentPlan | null>(null)
  const [planErr, setPlanErr] = useState<string | null>(null)
  const [deployErr, setDeployErr] = useState<string | null>(null)
  const [planLoading, setPlanLoading] = useState(false)
  // Monthly-quote state (issue 11 item 4 — plan-units estimate via POST /sizing/quote).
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
      return typeof window !== 'undefined' ? localStorage.getItem('deployments_expert') === 'true' : false
    } catch {
      return false
    }
  })
  const [versionFilter, setVersionFilter] = useState('')
  const [glossaryOpen, setGlossaryOpen] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem('deployments_expert', String(expertMode))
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

  const list = useOrgQuery(
    deploymentsKeys.list,
    (orgId) => fetchDeployments(orgId),
    {
      pollWhile: (data) => (data ?? []).some((d) => isDeploymentPollable(d.state)),
      pollMs: DEPLOYMENT_POLL_MS,
    },
  )

  const catalogQ = useOrgQuery(gpuKeys.catalog, (orgId) => fetchGpuCatalogEntries(orgId))

  const modelsQ = useOrgQuery(modelsKeys.list, (orgId) => fetchModels(orgId))

  const versionsQ = useOrgQuery(
    modelsKeys.versions(modelId),
    (orgId) => fetchModelVersions(orgId, modelId),
    { enabled: !!modelId },
  )

  const gpus: GpuCatalogEntry[] = catalogQ.data ?? []
  const effectiveGpuType = gpuType || gpus[0]?.id || ''
  const deployments: Deployment[] = list.data ?? []
  const count = deployments.length
  const models: Model[] = modelsQ.data ?? []
  const versions: ModelVersion[] = versionsQ.data ?? []
  const availableVersions = versions.filter((v) => v.lifecycleState === 'available' || !v.lifecycleState)
  const isPolling = deployments.some((d) => isDeploymentPollable(d.state))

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

  const stateCounts = useMemo(() => {
    const m: Record<string, number> = {}
    for (const d of deployments) {
      const s = String((d as unknown as Record<string, unknown>).state ?? 'unknown')
      m[s] = (m[s] ?? 0) + 1
    }
    return m
  }, [deployments])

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
      // through /sizing/validate-override first — do that here when they diverge.
      let effectivePlan = plan
      if (gpuType && gpuType !== plan.gpuType) {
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
      const deployment = await createDeployment(orgId, {
        modelId: modelId.trim(),
        versionId: versionId.trim(),
        name: name.trim() || `dep-${Date.now()}`,
        plan: effectivePlan,
        idleTimeoutSeconds: idleTimeout,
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
        void qc.invalidateQueries({ queryKey: ['deployments', activeOrgId] })
        toast({ variant: 'success', title: t('deployments.toast.deployCreatedTitle'), description: t('deployments.toast.deployCreatedDesc') })
      },
      onError: (e: unknown) => {
        const msg = formatApiError(e, t('deployments.error.deployFailed'))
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

  if (!activeOrgId) {
    return (
      <div className="space-y-6">
        <PageHeader
          titleKey="deployments.title"
          actions={<Badge variant="outline" className="shrink-0 font-mono text-xs">{t('deployments.count', { count: 0 })}</Badge>}
        />
        <Card className="border border-dashed border-enterprise-border bg-enterprise-bg shadow-none">
          <CardContent className="p-8 text-center">
            <p className="font-serif text-sm font-medium text-enterprise-text">{t('deployments.noOrg.title')}</p>
            <p className="mt-1 text-xs text-enterprise-muted">{t('deployments.noOrg.desc')}</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        titleKey="deployments.title"
        actions={
          <>
            <Badge variant="outline" className="shrink-0 font-mono text-xs">{t('deployments.count', { count })}</Badge>
            {/* 首位动作：新建部署 — 滚动到向导第一步 */}
            <Button
              size="sm"
              onClick={() => {
                document.getElementById('deploy-step-1')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                document.getElementById('deploy-step-1')?.focus()
              }}
              className="font-mono text-xs"
            >
              {t('deployments.list.newDeploy')} <span aria-hidden="true" className="ml-1">→</span>
            </Button>
            <Button
              size="sm"
              variant={expertMode ? 'default' : 'outline'}
              onClick={() => setExpertMode((v) => !v)}
              aria-pressed={expertMode}
              className="font-mono text-xs"
            >
              {t('deployments.expertMode')}
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>{t('deployments.list.title')}</CardTitle>
              <CardDescription>{t('deployments.list.desc')}</CardDescription>
            </div>
            {/* 轮询指示器 — 保留布局避免跳动，实现细节不再写成文案 */}
            <div className="flex min-h-[20px] items-center gap-2 font-mono text-xs" aria-live="polite" aria-atomic="true">
              <span
                className={`inline-flex items-center gap-1.5 ${isPolling ? 'text-enterprise-indigo' : 'invisible'} motion-safe:transition-opacity motion-reduce:transition-none`}
                role="status"
                aria-hidden={!isPolling}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                {t('deployments.stateMachine.polling', { seconds: DEPLOYMENT_POLL_MS / 1000 })}
              </span>
              <span className="sr-only">{isPolling ? t('deployments.stateMachine.pollingAria', { seconds: DEPLOYMENT_POLL_MS / 1000 }) : t('deployments.stateMachine.idle')}</span>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {list.isLoading ? (
            <ListSkeleton count={3} />
          ) : list.isError ? (
            <ListError message={list.error instanceof Error ? list.error.message : t('deployments.error.loadDeployments')} onRetry={() => list.refetch()} />
          ) : deployments.length === 0 ? (
            <ListEmpty
              variant="empty"
              illustration="deployments"
              title={t('deployments.noDeployments')}
              description={t('deployments.noDeploymentsDesc')}
              action={
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 rounded-full px-5 text-sm font-medium"
                  onClick={() => {
                    document.getElementById('deploy-step-1')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                  }}
                >
                  {t('deployments.goSizing')}
                </Button>
              }
            />
          ) : (
            <div className="space-y-2 motion-list">
              {deployments.map((d) => {
                const dr = d as unknown as Record<string, unknown>
                const dState = String(dr.state ?? 'unknown')
                const polling = isDeploymentPollable(d.state)
                const nameStr = String(dr.name ?? String(dr.id ?? '—'))
                const idStr = String(dr.id ?? '')
                return (
                  <ListRow
                    key={String(dr.id ?? dr.name ?? '')}
                    id={String(dr.id ?? '')}
                    title={nameStr}
                    badgeLabel={dState}
                    stateDomain="deployment"
                    primarySpec={`${String(dr.gpuType ?? '—')}×${String(dr.gpuCount ?? '—')}${polling ? ` · ${t('deployments.list.polling')}` : ''}`}
                    createdAt={dr.createdAt}
                    href={`/deployments/${String(dr.id ?? '')}`}
                    ariaLabel={`${nameStr} ${dState} ${String(dr.gpuType ?? '')}×${String(dr.gpuCount ?? '')}`}
                    expandContent={
                      <div className="space-y-2 font-mono text-xs">
                        <div className="flex items-center gap-2">
                          <span>{t('deployments.list.version')}</span>
                          <CopyableId id={dr.versionId} />
                          <span aria-hidden="true">·</span>
                          <span>{t('deployments.list.idle', { seconds: String(dr.idleTimeoutSeconds ?? '—') })}</span>
                        </div>
                        {dr.endpointUrl ? <div className="truncate">{t('deployments.list.endpoint', { url: String(dr.endpointUrl) })}</div> : <div className="text-enterprise-muted">{t('deployments.list.noEndpoint')}</div>}
                        <div className="flex flex-wrap gap-3 border-t border-enterprise-border pt-2">
                          <Link to={`/billing?deployment=${encodeURIComponent(nameStr)}`} className="inline-flex items-center gap-1 font-mono text-xs text-enterprise-indigo hover:text-[#6366F1]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.list.viewBilling')}</Link>
                          <Link to={`/observability?deploymentId=${encodeURIComponent(idStr)}`} className="inline-flex items-center gap-1 font-mono text-xs text-enterprise-indigo hover:text-[#6366F1]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.list.viewLogs')}</Link>
                        </div>
                      </div>
                    }
                  />
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>


      {/* Wizard progress — 4 steps */}
      <div className="flex items-center gap-0 font-mono text-xs" aria-label={t('deployments.wizard.progressAria')}>
        <div className="flex flex-col items-center gap-1 flex-1 min-w-0">
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-semibold shrink-0 ${
              step === 1
                ? 'border-enterprise-indigo bg-enterprise-indigo text-white'
                : step > 1
                  ? 'border-enterprise-indigo bg-enterprise-indigo text-white'
                  : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted'
            }`}
            aria-current={step === 1 ? 'step' : undefined}
          >
            {step > 1 ? '✓' : '1'}
          </span>
          <span className={`text-center ${step === 1 ? 'text-enterprise-text font-medium' : 'text-enterprise-muted'}`}>{t('deployments.wizard.pickModel')}</span>
        </div>
        <div className={`h-px flex-1 mx-1 sm:mx-2 ${step > 1 ? 'bg-enterprise-indigo' : 'bg-enterprise-border'}`} aria-hidden="true" />
        <div className={`flex flex-col items-center gap-1 flex-1 min-w-0 ${!canShowStep2 && step < 2 ? 'opacity-60' : ''}`}>
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-semibold shrink-0 ${
              step === 2
                ? 'border-enterprise-indigo bg-enterprise-indigo text-white'
                : step > 2
                  ? 'border-enterprise-indigo bg-enterprise-indigo text-white'
                  : !canShowStep2
                    ? 'border-enterprise-border bg-enterprise-bg text-enterprise-subtle opacity-60'
                    : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted'
            }`}
            aria-current={step === 2 ? 'step' : undefined}
          >
            {step > 2 ? '✓' : '2'}
          </span>
          <span className={`text-center ${step === 2 ? 'text-enterprise-text font-medium' : 'text-enterprise-muted'}`}>{t('deployments.wizard.pickVersion')}</span>
        </div>
        <div className={`h-px flex-1 mx-1 sm:mx-2 ${step > 2 ? 'bg-enterprise-indigo' : 'bg-enterprise-border'}`} aria-hidden="true" />
        <div className={`flex flex-col items-center gap-1 flex-1 min-w-0 ${!canShowStep3 && step < 3 ? 'opacity-60' : ''}`}>
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-semibold shrink-0 ${
              step === 3
                ? 'border-enterprise-indigo bg-enterprise-indigo text-white'
                : step > 3
                  ? 'border-enterprise-indigo bg-enterprise-indigo text-white'
                  : !canShowStep3
                    ? 'border-enterprise-border bg-enterprise-bg text-enterprise-subtle opacity-60'
                    : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted'
            }`}
            aria-current={step === 3 ? 'step' : undefined}
          >
            {step > 3 ? '✓' : '3'}
          </span>
          <span className={`text-center ${step === 3 ? 'text-enterprise-text font-medium' : 'text-enterprise-muted'}`}>{t('deployments.wizard.sizing')}</span>
        </div>
        <div className={`h-px flex-1 mx-1 sm:mx-2 ${step > 3 ? 'bg-enterprise-indigo' : 'bg-enterprise-border'}`} aria-hidden="true" />
        <div className={`flex flex-col items-center gap-1 flex-1 min-w-0 ${!canShowStep4 && step < 4 ? 'opacity-60' : ''}`}>
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-semibold shrink-0 ${
              step === 4
                ? 'border-enterprise-indigo bg-enterprise-indigo text-white'
                : step > 4
                  ? 'border-enterprise-indigo bg-enterprise-indigo text-white'
                  : !canShowStep4
                    ? 'border-enterprise-border bg-enterprise-bg text-enterprise-subtle opacity-60'
                    : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted'
            }`}
            aria-current={step === 4 ? 'step' : undefined}
          >
            {step > 4 ? '✓' : '4'}
          </span>
          <span className={`text-center ${step === 4 ? 'text-enterprise-text font-medium' : 'text-enterprise-muted'}`}>{t('deployments.wizard.deploy')}</span>
        </div>
        {canShowStep4 ? <span className="ml-2 hidden text-enterprise-success sm:inline">{t('deployments.wizard.validated')}</span> : null}
      </div>

      {searchParams.get('selectGpu') === '1' && activeOrgId ? (
        <Card className="border-[#6366F1]/30" id="gpu-select">
          <CardHeader>
            <CardTitle>{t('deployments.gpuSelect.title')}</CardTitle>
            <CardDescription>{t('deployments.gpuSelect.subtitle')}</CardDescription>
          </CardHeader>
          <CardContent>
            <GpuSelectCards activeOrgId={activeOrgId} selectedGpuType={effectiveGpuType} onSelect={setGpuType} />
          </CardContent>
        </Card>
      ) : null}

      {expertMode ? (
        <>
          {/* Expert flat form — original grid md:grid-cols-4 */}
          <Card>
            <CardHeader>
              <CardTitle>{t('deployments.sizing.title')}</CardTitle>
              <CardDescription>{t('deployments.sizing.desc')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="dep-modelId">{t('deployments.sizing.modelId')}</Label>
                  <div className="flex gap-2">
                    <Input id="dep-modelId" value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); setPlan(null); }} placeholder={t('deployments.placeholders.selectOrPaste')} className="flex-1 font-mono text-xs" />
                    <Select value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); setPlan(null); }} className="w-36 shrink-0 font-mono text-xs" aria-label={t('deployments.aria.selectModel')}>
                      <option value="">{modelsQ.isLoading ? t('common.loading') : t('deployments.sizing.selectPlaceholder')}</option>
                      {models.map((m) => {
                        const mr = m as unknown as Record<string, unknown>
                        return <option key={String(mr.id ?? mr.name ?? '')} value={String(mr.id ?? '')}>{String(mr.name ?? String(mr.id ?? '—'))} <span aria-hidden="true">·</span> {shortId(mr.id)}</option>
                      })}
                    </Select>
                  </div>
                  <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.sizing.required')}</span>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dep-versionId">{t('deployments.sizing.version')}</Label>
                  <div className="flex gap-2">
                    <Input id="dep-versionId" value={versionId} onChange={(e) => setVersionId(e.target.value)} placeholder={t('deployments.placeholders.availableVersion')} className="flex-1 font-mono text-xs" disabled={!modelId} />
                    <Select value={versionId} onChange={(e) => setVersionId(e.target.value)} className="w-36 shrink-0 font-mono text-xs" disabled={!modelId || versionsQ.isLoading} aria-label={t('deployments.aria.selectVersion')}>
                      <option value="">{!modelId ? t('deployments.sizing.pickModelFirst') : versionsQ.isLoading ? t('common.loading') : availableVersions.length ? t('deployments.placeholders.availableOption') : t('deployments.sizing.noAvailableVersions')}</option>
                      {availableVersions.map((v) => {
                        const vr = v as unknown as Record<string, unknown>
                        return <option key={String(vr.id ?? '')} value={String(vr.id ?? '')}>{shortId(vr.id)} <span aria-hidden="true">·</span> {String(vr.lifecycleState ?? '—')}</option>
                      })}
                      {versions.filter((v) => String((v as unknown as Record<string, unknown>).lifecycleState) !== 'available' && (v as unknown as Record<string, unknown>).lifecycleState).length > 0 ? (
                        <optgroup label={t('deployments.otherStates')}>
                          {versions.filter((v) => String((v as unknown as Record<string, unknown>).lifecycleState) !== 'available').map((v) => {
                            const vr = v as unknown as Record<string, unknown>
                            return <option key={String(vr.id ?? '')} value={String(vr.id ?? '')}>{shortId(vr.id)} <span aria-hidden="true">·</span> {String(vr.lifecycleState ?? '—')}</option>
                          })}
                        </optgroup>
                      ) : null}
                    </Select>
                  </div>
                  <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.fields.versionHint')}</span>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sizing-gpuType">{t('deployments.fields.gpuType')}</Label>
                  <Select id="sizing-gpuType" value={effectiveGpuType} onChange={(e) => setGpuType(e.target.value)}>
                    {gpus.length === 0 ? <option value="">{catalogQ.isLoading ? t('deployments.fields.loadingCatalog') : t('deployments.fields.noGpuCatalog')}</option> : null}
                    {gpus.map((g) => {
                      const gr = g as unknown as Record<string, unknown>
                      return <option key={String(gr.id ?? '')} value={String(gr.id ?? '')}>{String(gr.id ?? '—')} <span aria-hidden="true">·</span> {String(gr.vramMb ?? '—')}MB</option>
                    })}
                  </Select>
                  <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.fields.gpuTypeHint')}</span>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sizing-gpuCount">{t('deployments.fields.gpuCount')}</Label>
                  <Select id="sizing-gpuCount" value={String(gpuCount)} onChange={(e) => setGpuCount(Number(e.target.value))}>
                    {[1, 2, 4, 8].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </Select>
                  <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.fields.gpuCountHint')}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant={plan ? 'outline' : 'default'}
                  onClick={handlePlan}
                  loading={planLoading}
                  disabled={planLoading || !modelId.trim() || !versionId.trim()}
                  aria-busy={planLoading || undefined}
                >
                  {planLoading ? t('deployments.sizing.fetching') : t('deployments.sizing.preview')}
                </Button>
                <Button size="sm" variant="outline" onClick={() => catalogQ.refetch()}>{t('common.refresh')}</Button>
                {!plan ? <span className="inline-flex items-center text-xs text-enterprise-muted">{t('deployments.sizing.previewHint')}</span> : null}
              </div>

              {plan && (
                <div className="space-y-2 rounded-none border border-enterprise-border bg-enterprise-surface p-4">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-enterprise-text">
                    <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo motion-safe:animate-pulse motion-reduce:animate-none" />{plan.gpuType}×{plan.gpuCount}</span>
                    <span className="text-enterprise-muted">tp:{plan.tensorParallelSize}</span>
                    <span className="text-enterprise-muted">pp:{plan.pipelineParallelSize}</span>
                    <span className="text-enterprise-muted" aria-hidden="true">·</span>
                    <span>{plan.costPreview?.hourlyCostCny != null ? formatPrice(Number(plan.costPreview.hourlyCostCny), { per: 'h', locale }) : '—'}</span>
                    <span className="rounded-full bg-enterprise-success px-2 py-0.5 font-mono text-xs font-semibold text-white">{t('deployments.sizing.validated')}</span>
                  </div>
                  <div className="text-xs leading-5 text-enterprise-muted">{t('deployments.sizing.deploymentWillUse')}</div>
                </div>
              )}

              {!plan && modelId.trim() && versionId.trim() && effectiveGpuType ? (
                <div className="flex flex-wrap items-center gap-2 border-t border-enterprise-border pt-3">
                  <span className="text-xs text-enterprise-muted">{t('deployments.sizing.advanced')}</span>
                  <Button size="sm" variant="outline" onClick={() => create.mutate()} loading={create.isPending} className="font-mono text-xs">
                    {t('deployments.sizing.skipPreview')}
                  </Button>
                  <span className="text-xs text-enterprise-muted max-w-[50ch]">{t('deployments.sizing.skipPreviewHint')}</span>
                </div>
              ) : null}

              {planErr && <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">{planErr}</div>}
              {catalogQ.isError && (
                <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">
                  {catalogQ.error instanceof Error ? catalogQ.error.message : t('deployments.error.gpuCatalogFailed')}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className={!plan ? 'opacity-80' : undefined}>
            <CardHeader>
              <CardTitle>{t('deployments.deploy.title')}</CardTitle>
              <CardDescription>{t('deployments.deploy.desc')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="dep-name">{t('deployments.deployConfig.nameLabel')}</Label>
                  <Input id="dep-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('deployments.deployConfig.namePlaceholder')} />
                  <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.deployConfig.nameHint')}</span>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dep-idle">{t('deployments.deploy.idleLabel')}</Label>
                  <Input id="dep-idle" type="number" min={60} max={3600} value={String(idleTimeout)} onChange={(e) => setIdleTimeout(Number(e.target.value) || 300)} />
                  <span className="block font-mono text-xs leading-4 text-enterprise-muted">{t('deployments.idleHint', { seconds: idleTimeout })}</span>
                </div>
                <div className="space-y-1.5">
                  <Label>{t('deployments.deploy.plannedResources')}</Label>
                  <div className="flex items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface px-3 py-2.5 font-mono text-xs">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo motion-safe:animate-pulse motion-reduce:animate-none" />
                      {plan ? `${plan.gpuType}×${plan.gpuCount} · TP:${plan.tensorParallelSize} PP:${plan.pipelineParallelSize} · ${plan.costPreview?.hourlyCostCny != null ? formatPrice(Number(plan.costPreview.hourlyCostCny), { per: 'h', locale }) : '—'}` : `${effectiveGpuType || '—'}×${gpuCount} · ${t('deployments.deploy.manual')}`}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="ml-auto h-6 px-2 font-mono text-xs"
                      onClick={() => {
                        document.getElementById('sizing-gpuType')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                        document.getElementById('sizing-gpuType')?.focus()
                      }}
                    >{t('deployments.deploy.edit')}</Button>
                  </div>
                  <span className="block text-xs leading-none text-enterprise-muted">{plan ? t('deployments.deploy.planned', { gpuType: plan.gpuType, gpuCount: plan.gpuCount }) : t('deployments.deploy.previewRequired')}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant={plan ? 'default' : 'outline'}
                  onClick={() => create.mutate()}
                  loading={create.isPending}
                  disabled={!modelId.trim() || !versionId.trim() || !effectiveGpuType || !plan}
                  title={!plan ? t('deployments.deploy.needsPreviewTitle') : undefined}
                  aria-describedby={!plan ? 'deploy-help' : undefined}
                >
                  {plan ? t('deployments.deploy.deploy') : t('deployments.deploy.deployNeedsPreview')}
                </Button>
                {!plan ? <span id="deploy-help" className="sr-only">{t('deployments.deploy.validatedRequiredHint')}</span> : null}
                {!plan ? <span className="font-mono text-xs text-enterprise-muted">{t('deployments.deploy.validatedRequired')}</span> : null}
                <Button size="sm" variant="ghost" onClick={() => list.refetch()}>{t('common.refresh')}</Button>
              </div>

              {deployErr && <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">{deployErr}</div>}
              {create.isSuccess && <div role="status" aria-live="polite" className="rounded-none border border-enterprise-border bg-enterprise-surface p-3 text-xs text-enterprise-text">{t('deployments.deploy.deployed')}</div>}
            </CardContent>
          </Card>
        </>
      ) : (
        <>
          {/* Wizard step 1: Pick model */}
          <Card id="deploy-step-1" className={step === 1 ? 'border-[#6366F1]/30' : undefined}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold ${step === 1 ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : modelId ? 'border-enterprise-success bg-enterprise-success text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted'}`} aria-hidden="true">1</span>
                  <CardTitle>{t('deployments.pickModel.title')}</CardTitle>
                </div>
                {modelId ? <Badge variant="secondary" className="font-mono text-xs">{shortId(modelId)}</Badge> : null}
              </div>
              <CardDescription>{t('deployments.pickModel.desc')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {modelsQ.isLoading ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {[0,1,2,3].map((i) => <div key={i} className="h-20 rounded-none border border-enterprise-border bg-enterprise-surface motion-safe:animate-pulse" aria-hidden="true" />)}
                </div>
              ) : models.length === 0 ? (
                <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
                  <p className="font-mono text-xs text-enterprise-muted">{t('deployments.pickModel.empty')}</p>
                  <Link to="/models" className="mt-2 inline-flex font-mono text-xs text-enterprise-indigo hover:text-[#6366F1]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.pickModel.goToModels')}</Link>
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={t('deployments.aria.selectModel')}>
                  {models.map((m, idx) => {
                    const mr = m as unknown as Record<string, unknown>
                    const id = String(mr.id ?? '')
                    const isSelected = modelId === id
                    const selectedIdx = models.findIndex((mm) => String((mm as unknown as Record<string, unknown>).id ?? '') === modelId)
                    const rovingTabIndex = isSelected ? 0 : selectedIdx === -1 ? (idx === 0 ? 0 : -1) : -1
                    return (
                      <div
                        key={id}
                        role="radio"
                        aria-checked={isSelected}
                        aria-label={`${String(mr.name ?? id)} ${shortId(id)} ${String(mr.lifecycleState ?? '')}`}
                        onClick={() => handleModelSelect(id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            handleModelSelect(id)
                            return
                          }
                          if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
                            e.preventDefault()
                            const group = (e.currentTarget as HTMLElement).closest('[role="radiogroup"]')
                            if (!group) return
                            const items = Array.from(group.querySelectorAll('[role="radio"]')) as HTMLElement[]
                            const curIdx = items.indexOf(e.currentTarget as HTMLElement)
                            let nextIdx = curIdx
                            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (curIdx + 1) % items.length
                            else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (curIdx - 1 + items.length) % items.length
                            else if (e.key === 'Home') nextIdx = 0
                            else if (e.key === 'End') nextIdx = items.length - 1
                            const next = items[nextIdx]
                            if (next) next.focus()
                          }
                        }}
                        tabIndex={rovingTabIndex}
                        className={`flex flex-col rounded-none border p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg cursor-pointer motion-reduce:transition-none ${isSelected ? 'border-enterprise-indigo bg-enterprise-surface ring-2 ring-enterprise-indigo ring-offset-2 ring-offset-enterprise-bg' : 'border-enterprise-border bg-enterprise-surface hover:border-enterprise-dim hover:bg-enterprise-raised'}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-sm font-medium leading-none text-enterprise-text truncate">{String(mr.name ?? id)}</span>
                          <Badge variant={stateBadge(String(mr.lifecycleState ?? 'secondary')) as never} className="shrink-0 font-mono text-xs">{String(mr.lifecycleState ?? '—')}</Badge>
                        </div>
                        <div className="mt-1 flex items-center gap-2 font-mono text-xs text-enterprise-muted">
                          <span>{shortId(id)}</span>
                          <span aria-hidden="true">·</span>
                          <CopyableId id={mr.id} />
                        </div>
                        {selectedModel && isSelected ? <span className="mt-2 inline-flex rounded-full bg-enterprise-indigo px-2 py-0.5 font-mono text-xs font-semibold text-white">{t('deployments.pickModel.selected')}</span> : null}
                        <span className="mt-3 inline-flex w-full items-center justify-center rounded-full border border-enterprise-border bg-enterprise-bg px-4 py-1.5 font-mono text-xs font-medium text-enterprise-text group-hover:border-enterprise-dim group-hover:bg-enterprise-raised" aria-hidden="true">
                          {t('deployments.selectModel')}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
              {modelsQ.isError ? <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">{modelsQ.error instanceof Error ? modelsQ.error.message : t('deployments.error.loadModelsFailed')}</div> : null}
              {/* Expert hidden original controls */}
              <details className="rounded-none border border-enterprise-border bg-enterprise-bg px-3 py-2">
                <summary className="cursor-pointer list-none font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.pickModel.expert')}</summary>
                <div className="mt-3 flex gap-2">
                  <Input value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); setPlan(null); if (e.target.value) setStep(2); else setStep(1); }} placeholder={t('deployments.placeholders.selectOrPaste')} className="flex-1 font-mono text-xs" aria-label={t('deployments.aria.expertModelId')} />
                  <Select value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); setPlan(null); if (e.target.value) setStep(2); else setStep(1); }} className="w-36 shrink-0 font-mono text-xs" aria-label={t('deployments.aria.selectModel')}>
                    <option value="">{modelsQ.isLoading ? t('common.loading') : t('deployments.sizing.selectPlaceholder')}</option>
                    {models.map((m) => {
                      const mr = m as unknown as Record<string, unknown>
                      return <option key={String(mr.id ?? mr.name ?? '')} value={String(mr.id ?? '')}>{String(mr.name ?? String(mr.id ?? '—'))} <span aria-hidden="true">·</span> {shortId(mr.id)}</option>
                    })}
                  </Select>
                </div>
              </details>
              {modelId && canShowStep2 ? (
                <div className="flex justify-end">
                  <Button size="sm" variant="ghost" onClick={() => setStep(2)} className="font-mono text-xs">{t('deployments.pickModel.next')}</Button>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Wizard step 2: Pick version */}
          <Card id="deploy-step-2" className={!canShowStep2 ? 'opacity-60' : step === 2 ? 'border-[#6366F1]/30' : undefined} aria-disabled={!canShowStep2}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold ${!canShowStep2 ? 'border-enterprise-border bg-enterprise-bg text-enterprise-subtle' : step === 2 ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : versionId ? 'border-enterprise-success bg-enterprise-success text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted'}`} aria-hidden="true">2</span>
                  <CardTitle>{t('deployments.pickVersion.title')}</CardTitle>
                </div>
                {versionId ? <Badge variant="secondary" className="font-mono text-xs">{shortId(versionId)}</Badge> : null}
              </div>
              <CardDescription>{t('deployments.pickVersion.desc')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {!canShowStep2 ? (
                <p className="font-mono text-xs text-enterprise-subtle">{t('deployments.pickVersion.selectModelFirst')}</p>
              ) : versionsQ.isLoading ? (
                <div className="flex flex-wrap gap-2">
                  {[0,1,2].map((i) => <span key={i} className="h-7 w-20 rounded-full border border-enterprise-border bg-enterprise-surface motion-safe:animate-pulse" aria-hidden="true" />)}
                </div>
              ) : availableVersions.length === 0 ? (
                <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-4 text-center">
                  <p className="font-mono text-xs text-enterprise-muted">{t('deployments.pickVersion.noAvailable')}</p>
                </div>
              ) : (
                <>
                  <div className="flex gap-2">
                    <Input value={versionFilter} onChange={(e) => setVersionFilter(e.target.value)} placeholder={t('deployments.pickVersion.filterPlaceholder')} className="max-w-sm font-mono text-xs" aria-label={t('deployments.aria.filterVersions')} disabled={!canShowStep2} />
                    {versionFilter ? <Button size="sm" variant="ghost" onClick={() => setVersionFilter('')} className="font-mono text-xs">{t('deployments.pickVersion.clear')}</Button> : null}
                  </div>
                  <div className="flex flex-wrap gap-3" role="radiogroup" aria-label={t('deployments.aria.selectVersion')}>
                    {filteredAvailableVersions.map((v) => {
                      const vr = v as unknown as Record<string, unknown>
                      const id = String(vr.id ?? '')
                      const isSelected = versionId === id
                      return (
                        <button
                          key={id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          aria-label={`${shortId(id)} ${String(vr.lifecycleState ?? '')}`}
                          onClick={() => handleVersionSelect(id)}
                          disabled={!canShowStep2}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg disabled:opacity-50 disabled:pointer-events-none motion-reduce:transition-none ${isSelected ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:border-enterprise-dim hover:bg-enterprise-raised hover:text-enterprise-text'}`}
                        >
                          <span>{shortId(id)}</span>
                          {vr.tag ? <span className={`rounded-full px-1.5 py-0.5 text-xs ${isSelected ? 'bg-[#FAFAFA]/20 text-white' : 'bg-enterprise-border text-enterprise-muted'}`}>{String(vr.tag)}</span> : null}
                          <span className={`h-1.5 w-1.5 rounded-full ${isSelected ? 'bg-enterprise-inverse' : 'bg-enterprise-success'}`} aria-hidden="true" />
                        </button>
                      )
                    })}
                  </div>
                  {filteredAvailableVersions.length === 0 ? <p className="font-mono text-xs text-enterprise-muted">{t('deployments.pickVersion.noMatch', { query: versionFilter })}</p> : null}
                  <p className="font-mono text-xs leading-none text-enterprise-muted">{t('deployments.pickVersion.availableOnly')}</p>
                </>
              )}
              {versionsQ.isError ? <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">{versionsQ.error instanceof Error ? versionsQ.error.message : t('deployments.error.loadVersionsFailed')}</div> : null}
              <details className="rounded-none border border-enterprise-border bg-enterprise-bg px-3 py-2">
                <summary className="cursor-pointer list-none font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.pickVersion.expert')}</summary>
                <div className="mt-3 flex gap-2">
                  <Input value={versionId} onChange={(e) => setVersionId(e.target.value)} placeholder={t('deployments.placeholders.availableVersion')} className="flex-1 font-mono text-xs" disabled={!modelId} aria-label={t('deployments.aria.expertVersionId')} />
                  <Select value={versionId} onChange={(e) => setVersionId(e.target.value)} className="w-36 shrink-0 font-mono text-xs" disabled={!modelId || versionsQ.isLoading} aria-label={t('deployments.aria.selectVersion')}>
                    <option value="">{!modelId ? t('deployments.sizing.pickModelFirst') : versionsQ.isLoading ? t('common.loading') : availableVersions.length ? t('deployments.placeholders.availableOption') : t('deployments.sizing.noAvailableVersions')}</option>
                    {availableVersions.map((v) => {
                      const vr = v as unknown as Record<string, unknown>
                      return <option key={String(vr.id ?? '')} value={String(vr.id ?? '')}>{shortId(vr.id)} <span aria-hidden="true">·</span> {String(vr.lifecycleState ?? '—')}</option>
                    })}
                  </Select>
                </div>
              </details>
              {versionId && canShowStep3 ? (
                <div className="flex justify-end">
                  <Button size="sm" variant="ghost" onClick={() => setStep(3)} className="font-mono text-xs">{t('deployments.pickVersion.next')}</Button>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Wizard step 3: Sizing preview */}
          <Card id="deploy-step-3" className={!canShowStep3 ? 'opacity-60' : step === 3 ? 'border-[#6366F1]/30' : undefined} aria-disabled={!canShowStep3}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold ${!canShowStep3 ? 'border-enterprise-border bg-enterprise-bg text-enterprise-subtle' : step === 3 ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : plan ? 'border-enterprise-success bg-enterprise-success text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted'}`} aria-hidden="true">3</span>
                  <CardTitle>{t('deployments.sizingPreview.title')}</CardTitle>
                </div>
                {plan ? <span className="rounded-full bg-enterprise-success px-2 py-0.5 font-mono text-xs font-semibold text-white">{t('deployments.sizing.validated')}</span> : null}
              </div>
              <CardDescription>{t('deployments.sizingPreview.desc')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!canShowStep3 ? (
                <p className="font-mono text-xs text-enterprise-subtle">{t('deployments.sizingPreview.pickFirst')}</p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant={plan ? 'outline' : 'default'}
                      onClick={handlePlan}
                      loading={planLoading}
                      disabled={planLoading || !modelId.trim() || !versionId.trim()}
                      aria-busy={planLoading || undefined}
                      id="sizing-preview-btn"
                    >
                      {planLoading ? t('deployments.sizing.fetching') : t('deployments.sizing.preview')}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => catalogQ.refetch()}>{t('common.refresh')}</Button>
                    {!plan ? <span className="inline-flex items-center font-mono text-xs text-enterprise-muted">{t('deployments.sizing.previewHint')}</span> : <span className="inline-flex items-center font-mono text-xs text-enterprise-success">{t('deployments.sizingPreview.hintValidated')}</span>}
                  </div>

                  {plan ? (
                    <div className="space-y-2 rounded-none border border-enterprise-border bg-enterprise-surface p-4">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-enterprise-text">
                        <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />{plan.gpuType}×{plan.gpuCount}</span>
                        <span className="text-enterprise-muted">tp:{plan.tensorParallelSize}</span>
                        <span className="text-enterprise-muted">pp:{plan.pipelineParallelSize}</span>
                        <span className="text-enterprise-muted" aria-hidden="true">·</span>
                        <span>{plan.costPreview?.hourlyCostCny != null ? formatPrice(Number(plan.costPreview.hourlyCostCny), { per: 'h', locale }) : '—'}</span>
                        <span className="rounded-full bg-enterprise-success px-2 py-0.5 font-mono text-xs font-semibold text-white">{t('deployments.sizing.validated')}</span>
                      </div>
                      <div className="font-mono text-xs leading-5 text-enterprise-muted">{t('deployments.sizing.deploymentWillUse')}</div>

                      {/* Monthly quote (issue 11 item 4) — plan-units estimate on the
                          occupancy basis: platformFee + GPU usage, billed GPU-hours.
                          Volume is customer-stated; the figure has no per-unit rates. */}
                      <div className="border-t border-enterprise-border pt-3">
                        <div className="font-mono text-xs font-medium text-enterprise-text">{t('deployments.quote.title')}</div>
                        <div className="mt-2 grid gap-2 sm:grid-cols-3">
                          <div className="space-y-1">
                            <Label htmlFor="quote-reqs" className="font-mono text-xs text-enterprise-muted">{t('deployments.quote.reqsLabel')}</Label>
                            <Input id="quote-reqs" type="number" min={1} value={String(quoteReqs)} onChange={(e) => setQuoteReqs(Math.max(1, Number(e.target.value) || 1))} className="h-8 font-mono text-xs" />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="quote-tokens" className="font-mono text-xs text-enterprise-muted">{t('deployments.quote.tokensLabel')}</Label>
                            <Input id="quote-tokens" type="number" min={1} value={String(quoteTokens)} onChange={(e) => setQuoteTokens(Math.max(1, Number(e.target.value) || 1))} className="h-8 font-mono text-xs" />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="quote-conc" className="font-mono text-xs text-enterprise-muted">{t('deployments.quote.concLabel')}</Label>
                            <Input id="quote-conc" type="number" min={1} value={String(quoteConc)} onChange={(e) => setQuoteConc(Math.max(1, Number(e.target.value) || 1))} className="h-8 font-mono text-xs" />
                          </div>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <Button size="sm" variant="outline" onClick={handleQuote} loading={quoteLoading} className="font-mono text-xs">
                            {t('deployments.quote.submit')}
                          </Button>
                          {quoteErr ? <span className="font-mono text-xs text-enterprise-danger">{quoteErr}</span> : null}
                        </div>
                        {quote ? (
                          <div className="mt-3 space-y-1.5 font-mono text-xs">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="text-base font-semibold tabular-nums text-enterprise-text">{formatPrice(quote.monthlyTotalCny, { locale })}</span>
                              <span className="text-enterprise-muted">{t('deployments.quote.perMonth')}</span>
                              <span className="text-enterprise-subtle">· {quote.deployment.gpuType}×{quote.deployment.gpuCount} · {t('deployments.quote.gpuHours', { hours: quote.billedGpuHoursPerMonth })}</span>
                            </div>
                            <div className="flex flex-wrap gap-3 text-enterprise-muted">
                              <span>{t('deployments.quote.feeLine', { fee: formatPrice(quote.platformFeeCnyPerMonth, { locale }), plan: quote.plan })}</span>
                              <span>{t('deployments.quote.usageLine', { usage: formatPrice(quote.gpuUsageCnyPerMonth, { locale }) })}</span>
                            </div>
                            {quote.warnings.length ? <p className="leading-5 text-enterprise-subtle">{quote.warnings.join(' ')}</p> : null}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {/* Keep gpu selectors visible for transparency but not primary - hidden unless plan or expert? Show read-only after plan, else selectors enabled */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="sizing-gpuType">{t('deployments.fields.gpuType')}</Label>
                      <Select id="sizing-gpuType" value={effectiveGpuType} onChange={(e) => setGpuType(e.target.value)} disabled={!canShowStep3}>
                        {gpus.length === 0 ? <option value="">{catalogQ.isLoading ? t('deployments.fields.loadingCatalog') : t('deployments.fields.noGpuCatalog')}</option> : null}
                        {gpus.map((g) => {
                          const gr = g as unknown as Record<string, unknown>
                          return <option key={String(gr.id ?? '')} value={String(gr.id ?? '')}>{String(gr.id ?? '—')} <span aria-hidden="true">·</span> {String(gr.vramMb ?? '—')}MB</option>
                        })}
                      </Select>
                      <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.fields.gpuTypeHint')}</span>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="sizing-gpuCount">{t('deployments.fields.gpuCount')}</Label>
                      <Select id="sizing-gpuCount" value={String(gpuCount)} onChange={(e) => setGpuCount(Number(e.target.value))} disabled={!canShowStep3}>
                        {[1, 2, 4, 8].map((n) => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </Select>
                      <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.fields.gpuCountHint')}</span>
                    </div>
                  </div>

                  {plan && (
                    <div className="flex justify-end">
                      <Button size="sm" variant="outline" onClick={() => setStep(4)} className="font-mono text-xs">{t('deployments.sizingPreview.continue')}</Button>
                    </div>
                  )}

                  {/* Skip preview as ghost under Expert only */}
                  {expertMode && !plan && modelId.trim() && versionId.trim() && effectiveGpuType ? (
                    <div className="flex flex-wrap items-center gap-2 border-t border-enterprise-border pt-3">
                      <span className="text-xs text-enterprise-muted">{t('deployments.sizing.advanced')}</span>
                      <Button size="sm" variant="ghost" onClick={() => create.mutate()} loading={create.isPending} className="font-mono text-xs border border-enterprise-border">
                        {t('deployments.sizing.skipPreview')}
                      </Button>
                      <span className="text-xs text-enterprise-muted max-w-[50ch]">{t('deployments.sizing.skipPreviewHint')}</span>
                    </div>
                  ) : null}
                  {!expertMode && !plan && modelId.trim() && versionId.trim() ? (
                    <p className="font-mono text-xs text-enterprise-subtle">{t('deployments.sizingPreview.expertSkip')}</p>
                  ) : null}

                  {planErr && <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">{planErr}</div>}
                  {catalogQ.isError && (
                    <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">
                      {catalogQ.error instanceof Error ? catalogQ.error.message : t('deployments.error.gpuCatalogFailed')}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {/* Wizard step 4: Deploy config */}
          <Card id="deploy-step-4" className={!canShowStep4 ? 'opacity-60' : step === 4 ? 'border-[#6366F1]/30' : undefined} aria-disabled={!canShowStep4}>
            <CardHeader>
              <div className="flex items-center gap-2">
                <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold ${!canShowStep4 ? 'border-enterprise-border bg-enterprise-bg text-enterprise-subtle' : step === 4 ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted'}`} aria-hidden="true">4</span>
                <CardTitle>{t('deployments.deployConfig.title')}</CardTitle>
              </div>
              <CardDescription>{t('deployments.deployConfig.desc')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!canShowStep4 ? (
                <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-4">
                  <p className="font-mono text-xs text-enterprise-muted">{t('deployments.deployConfig.validatedRequired')}</p>
                </div>
              ) : null}
              <div className={`grid gap-3 md:grid-cols-3 ${!canShowStep4 ? 'pointer-events-none opacity-50' : ''}`}>
                <div className="space-y-1.5">
                  <Label htmlFor="dep-name">{t('deployments.deployConfig.nameLabel')}</Label>
                  <Input id="dep-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('deployments.deployConfig.namePlaceholder')} disabled={!canShowStep4} />
                  <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.deployConfig.nameHint')}</span>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dep-idle">{t('deployments.deploy.idleLabel')}</Label>
                  <Input id="dep-idle" type="number" min={60} max={3600} value={String(idleTimeout)} onChange={(e) => setIdleTimeout(Number(e.target.value) || 300)} disabled={!canShowStep4} />
                  <span className="block font-mono text-xs leading-4 text-enterprise-muted">{t('deployments.idleHint', { seconds: idleTimeout })}</span>
                </div>
                <div className="space-y-1.5">
                  <Label>{t('deployments.deploy.plannedResources')}</Label>
                  <div className="flex items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface px-3 py-2.5 font-mono text-xs">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-indigo motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                      <span className="truncate">{plan ? `${plan.gpuType}×${plan.gpuCount} · TP:${plan.tensorParallelSize} PP:${plan.pipelineParallelSize} · ${plan.costPreview?.hourlyCostCny != null ? formatPrice(Number(plan.costPreview.hourlyCostCny), { per: 'h', locale }) : '—'}` : `${effectiveGpuType || '—'}×${gpuCount} · ${t('deployments.deploy.manual')}`}</span>
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="ml-auto h-6 shrink-0 px-2 font-mono text-xs"
                      onClick={() => {
                        document.getElementById('deploy-step-3')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                        document.getElementById('sizing-gpuType')?.focus()
                      }}
                      disabled={!canShowStep3}
                    >{t('deployments.deploy.edit')}</Button>
                  </div>
                  <span className="block text-xs leading-none text-enterprise-muted">{plan ? t('deployments.deploy.planned', { gpuType: plan.gpuType, gpuCount: plan.gpuCount }) : t('deployments.deploy.previewRequired')}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant={plan ? 'default' : 'outline'}
                  onClick={() => create.mutate()}
                  loading={create.isPending}
                  disabled={!modelId.trim() || !versionId.trim() || !effectiveGpuType || !plan}
                  title={!plan ? t('deployments.deploy.needsPreviewTitle') : undefined}
                  aria-describedby={!plan ? 'deploy-help' : undefined}
                >
                  {plan ? t('deployments.deploy.deploy') : t('deployments.deploy.deployNeedsPreview')}
                </Button>
                {!plan ? <span id="deploy-help" className="sr-only">{t('deployments.deploy.validatedRequiredHint')}</span> : null}
                {!plan ? <span className="font-mono text-xs text-enterprise-muted">{t('deployments.deploy.validatedRequired')}</span> : null}
                <Button size="sm" variant="ghost" onClick={() => list.refetch()}>{t('common.refresh')}</Button>
              </div>

              {deployErr && <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">{deployErr}</div>}
              {create.isSuccess && <div role="status" aria-live="polite" className="rounded-none border border-enterprise-border bg-enterprise-surface p-3 text-xs text-enterprise-text">{t('deployments.deploy.deployed')}</div>}
              {planErr && !plan ? <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">{planErr}</div> : null}
            </CardContent>
          </Card>
        </>
      )}

      {/* 部署状态说明 — 折叠文档：状态机图/辅助状态/词汇表收进 details，不再占据首屏；原始枚举仅在此展示 */}
      <details className="rounded-none border border-enterprise-border bg-enterprise-bg">
        <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 px-4 py-2 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
          <span>{t('deployments.stateMachine.detailsSummary')}</span>
          <span className="ml-auto font-mono text-enterprise-subtle" aria-hidden="true">?</span>
        </summary>
        <div className="space-y-3 border-t border-enterprise-border p-4">
          <p className="font-mono text-xs text-enterprise-muted">{t('deployments.stateMachine.title')}</p>

          {/* Main flow row: 4 cells in single row, highlighted when count>0 */}
          <div className="grid grid-cols-4 gap-px bg-enterprise-border border border-enterprise-border rounded-none overflow-hidden">
            {DEPLOYMENT_MAIN_FLOW.map((s) => {
              const cnt = stateCounts[s] ?? 0
              const present = cnt > 0
              const h = humanStateLabel(s, { t, domain: 'deployment' })
              return (
                <div
                  key={s}
                  className={`relative p-3 ${present ? 'bg-[#6366F1]/15 ring-1 ring-inset ring-[#6366F1]/30 opacity-100' : 'bg-enterprise-bg opacity-60'}`}
                  aria-label={`${s} ${cnt} deployments`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-mono text-xs font-semibold tracking-tight ${present ? 'text-white' : 'text-enterprise-muted'}`}>{h.label}</span>
                    {cnt > 0 ? <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-enterprise-indigo px-1.5 font-mono text-xs font-bold text-white tabular-nums">{cnt}</span> : <span className="font-mono text-xs text-enterprise-subtle">0</span>}
                  </div>
                  <p className={`mt-1 font-mono text-xs leading-4 ${present ? 'text-enterprise-text' : 'text-enterprise-subtle'}`}>{t(`deployments.stateDescriptions.${s}`, { defaultValue: s } as never)}</p>
                  <span className="mt-2 inline-flex">
                    <Badge variant={stateBadge(s) as never} className="font-mono text-xs" title={s}>{s}</Badge>
                  </span>
                </div>
              )
            })}
          </div>

          {/* Idle branch row: muted secondary */}
          <div className="border border-enterprise-border bg-enterprise-bg p-2">
            <div className="flex items-center gap-2 font-mono text-xs text-enterprise-subtle">
              <span aria-hidden="true">└─</span>
              <span>{t('deployments.stateMachine.idleBranch')}</span>
              <span className="text-enterprise-muted" aria-hidden="true">·</span>
              <span className="text-enterprise-muted">{t('deployments.stateMachine.autoscale')}</span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-px bg-enterprise-border border border-enterprise-border rounded-none overflow-hidden">
              {DEPLOYMENT_IDLE_BRANCH.map((s) => {
                const cnt = stateCounts[s] ?? 0
                const present = cnt > 0
                const h = humanStateLabel(s, { t, domain: 'deployment' })
                return (
                  <div key={s} className={`px-3 py-2 ${present ? 'bg-[#6366F1]/15 ring-1 ring-inset ring-[#6366F1]/30 opacity-100' : 'bg-enterprise-bg opacity-60'}`}>
                    <div className="flex items-center justify-between gap-1">
                      <span className={`font-mono text-xs font-medium tracking-tight ${present ? 'text-white font-bold' : 'text-enterprise-subtle'}`}>{h.label}</span>
                      <span className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-xs tabular-nums ${present ? 'bg-enterprise-indigo text-white font-bold' : 'bg-enterprise-border text-enterprise-subtle'}`}>{cnt}</span>
                    </div>
                    <p className={`mt-0.5 font-mono text-xs leading-4 ${present ? 'text-enterprise-text' : 'text-enterprise-subtle'}`}>{t(`deployments.stateDescriptions.${s}`, { defaultValue: s } as never)}</p>
                    <span className="mt-1 inline-flex">
                      <Badge variant={stateBadge(s) as never} className="font-mono text-xs scale-90 origin-left" title={s}>{s}</Badge>
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* AUX states: pills + glossary */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-enterprise-subtle">{t('deployments.stateMachine.aux')}</span>
            {DEPLOYMENT_AUX_STATES.map((s) => {
              const cnt = stateCounts[s] ?? 0
              const present = cnt > 0
              const h = humanStateLabel(s, { t, domain: 'deployment' })
              return (
                <span key={s} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-xs ${present ? 'border-enterprise-indigo bg-[#6366F1]/15 text-enterprise-indigo' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted opacity-70'}`}>
                  <Badge variant={stateBadge(s) as never} className="font-mono text-xs scale-90" title={s}>{s}</Badge>
                  <span className="tabular-nums">{cnt}</span>
                  <span className="hidden sm:inline text-enterprise-subtle">{h.label}</span>
                </span>
              )
            })}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setGlossaryOpen((v) => !v)}
              aria-expanded={glossaryOpen}
              aria-controls="deploy-glossary"
              className="ml-auto font-mono text-xs"
            >
              {glossaryOpen ? t('deployments.glossary.hide') : t('deployments.glossary.show')}
            </Button>
          </div>
          {glossaryOpen ? (
            <div id="deploy-glossary" className="space-y-2 border border-enterprise-border bg-enterprise-surface p-3">
              <p className="font-mono text-xs font-medium text-enterprise-text">{t('deployments.glossary.title')}</p>
              <BlueprintGrid className="gap-px bg-enterprise-border rounded-none overflow-hidden" cols={2}>
                {([...DEPLOYMENT_MAIN_FLOW, ...DEPLOYMENT_IDLE_BRANCH, ...DEPLOYMENT_AUX_STATES] as const).map((s, idx) => {
                  const n = String(idx + 1).padStart(2, '0')
                  return (
                    <NumberedRow
                      key={s}
                      num={n}
                      title={s}
                      description={t(`deployments.stateDescriptions.${s}`, { defaultValue: s } as never)}
                      className="focus-visible:ring-enterprise-indigo"
                    >
                      <span className="mt-1 inline-flex items-center gap-2">
                        <Badge variant={stateBadge(s) as never} className="font-mono text-xs">{s}</Badge>
                        <span className="font-mono text-xs tabular-nums text-enterprise-muted">{stateCounts[s] ?? 0}</span>
                      </span>
                    </NumberedRow>
                  )
                })}
              </BlueprintGrid>
            </div>
          ) : null}
        </div>
      </details>

    </div>
  )
}
