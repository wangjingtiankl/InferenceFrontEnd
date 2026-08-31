import { useEffect, useState, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { useToast } from '@/components/ui/toast'
import { ListRow, ListSkeleton, ListEmpty, ListError } from '@/components/ui/list-row'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { PageHeader } from '@/components/PageHeader'
import { BlueprintGrid } from '@/components/blueprint/BlueprintGrid'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import type { Deployment, DeploymentPlan, GpuType, Model, ModelVersion } from '@/types/api'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'

const POLLING_STATES: Record<string, true> = { creating: true, provisioning: true, loading: true, cold_starting: true, scaling_down: true }
const MAIN_FLOW = ['creating', 'provisioning', 'loading', 'ready'] as const
const IDLE_BRANCH = ['idle', 'scaling_down', 'scaled_to_zero'] as const
const AUX_STATES = ['cold_starting', 'failed'] as const

const STATE_DESCRIPTIONS: Record<string, string> = {
  creating: 'initializing deployment record',
  provisioning: 'acquiring GPU pool',
  loading: 'runtime loading',
  ready: 'serving — inference live',
  idle: 'idle — awaiting traffic',
  scaling_down: 'draining 30s',
  scaled_to_zero: 'autoscaled to zero — cold start on next request',
  cold_starting: 'warming — re-provisioning',
  failed: 'terminal — create replacement',
}

function shortId(value: unknown, len = 8): string {
  if (value == null) return '—'
  const s = String(value)
  return s.length <= len ? s : s.slice(0, len)
}

export function Deployments() {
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

  const list = useQuery({
    queryKey: ['deployments', activeOrgId],
    queryFn: (): Promise<Deployment[]> => apiFetch<Deployment[]>('/deployments', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
    refetchInterval: (q) => {
      const deps = (q.state.data ?? []) as Deployment[]
      const polling = deps.some((d) => POLLING_STATES[d.state])
      return polling ? DEPLOYMENT_POLL_MS : false
    },
  })

  const catalogQ = useQuery({
    queryKey: ['gpu-catalog', activeOrgId],
    queryFn: (): Promise<GpuType[]> => apiFetch<GpuType[]>('/gpu/catalog', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const modelsQ = useQuery({
    queryKey: ['models', activeOrgId],
    queryFn: (): Promise<Model[]> => apiFetch<Model[]>('/models', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const versionsQ = useQuery({
    queryKey: ['model-versions', modelId, activeOrgId],
    queryFn: (): Promise<ModelVersion[]> => apiFetch<ModelVersion[]>(`/models/${modelId}/versions`, { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId && !!modelId,
  })

  const gpus: GpuType[] = catalogQ.data ?? []
  const effectiveGpuType = gpuType || gpus[0]?.id || ''
  const deployments: Deployment[] = list.data ?? []
  const count = deployments.length
  const models: Model[] = modelsQ.data ?? []
  const versions: ModelVersion[] = versionsQ.data ?? []
  const availableVersions = versions.filter((v) => v.lifecycleState === 'available' || !v.lifecycleState)
  const isPolling = deployments.some((d) => POLLING_STATES[d.state])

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
    if (!activeOrgId) { setPlanErr('Select org first'); return }
    if (!modelId.trim() || !versionId.trim()) { setPlanErr('Need modelId + versionId'); return }
    setPlanErr(null)
    setPlanLoading(true)
    try {
      const planObj = await apiFetch<DeploymentPlan>('/sizing/plan', {
        method: 'POST',
        orgId: activeOrgId,
        body: JSON.stringify({ modelId: modelId.trim(), versionId: versionId.trim(), orgId: activeOrgId }),
      })
      setPlan(planObj)
      if (planObj?.gpuType) setGpuType(planObj.gpuType)
      if (planObj?.gpuCount) setGpuCount(planObj.gpuCount)
      toast({ variant: 'success', title: 'Sizing plan ready', description: `${planObj.gpuType}×${planObj.gpuCount}` })
      setStep(4)
      // hint scroll to step 4
      setTimeout(() => {
        document.getElementById('deploy-step-4')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
      }, 80)
    } catch (e) {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Plan failed'
      setPlanErr(msg)
      toast({ variant: 'error', title: 'Sizing failed', description: msg })
    } finally {
      setPlanLoading(false)
    }
  }

  const create = useMutation({
    mutationFn: () => {
      if (!activeOrgId) throw new Error('Select org')
      if (!modelId.trim() || !versionId.trim()) throw new Error('Need modelId + versionId')
      const resolvedGpuType = plan?.gpuType || effectiveGpuType
      const resolvedGpuCount = plan?.gpuCount || gpuCount
      if (!resolvedGpuType) throw new Error('Need gpuType')
      return apiFetch<Deployment>('/deployments', {
        method: 'POST',
        orgId: activeOrgId,
        body: JSON.stringify({
          modelId: modelId.trim(),
          versionId: versionId.trim(),
          gpuType: resolvedGpuType,
          gpuCount: resolvedGpuCount,
          name: name.trim() || `dep-${Date.now()}`,
          idleTimeoutSeconds: idleTimeout,
          orgId: activeOrgId,
        }),
      })
    },
    onSuccess: () => {
      setDeployErr(null)
      void qc.invalidateQueries({ queryKey: ['deployments', activeOrgId] })
      toast({ variant: 'success', title: 'Deployment created', description: 'Provisioning — status updates automatically.' })
    },
    onError: (e: unknown) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Deploy failed'
      setDeployErr(msg)
      toast({ variant: 'error', title: 'Deploy failed', description: msg })
    },
  })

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
          title="部署"
          enTitle="Deployments"
          actions={<Badge variant="outline" className="shrink-0 font-mono text-xs">0 deployments</Badge>}
        />
        <Card className="border border-dashed border-[#222225] bg-[#000] shadow-none">
          <CardContent className="p-8 text-center">
            <p className="font-serif text-sm font-medium text-[#FAFAFA]">No organization selected</p>
            <p className="mt-1 text-xs text-[#A1A1AA]">Select an organization to manage deployments.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="部署"
        enTitle="Deployments"
        actions={
          <>
            <Badge variant="outline" className="shrink-0 font-mono text-xs">{count} deployments</Badge>
            <Button
              size="sm"
              variant={expertMode ? 'default' : 'outline'}
              onClick={() => setExpertMode((v) => !v)}
              aria-pressed={expertMode}
              className="font-mono text-xs"
            >
              Expert mode
            </Button>
          </>
        }
      />

      {/* Wizard progress — 4 steps */}
      <div className="flex items-center gap-0 font-mono text-xs" aria-label="Deployment wizard progress">
        <div className="flex flex-col items-center gap-1 flex-1 min-w-0">
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-semibold shrink-0 ${
              step === 1
                ? 'border-[#6366F1] bg-[#6366F1] text-white'
                : step > 1
                  ? 'border-[#6366F1] bg-[#6366F1] text-white'
                  : 'border-[#222225] bg-[#111113] text-[#A1A1AA]'
            }`}
            aria-current={step === 1 ? 'step' : undefined}
          >
            {step > 1 ? '✓' : '1'}
          </span>
          <span className={`text-center ${step === 1 ? 'text-[#FAFAFA] font-medium' : 'text-[#A1A1AA]'}`}>Pick model</span>
        </div>
        <div className={`h-px flex-1 mx-1 sm:mx-2 ${step > 1 ? 'bg-[#6366F1]' : 'bg-[#222225]'}`} aria-hidden="true" />
        <div className={`flex flex-col items-center gap-1 flex-1 min-w-0 ${!canShowStep2 && step < 2 ? 'opacity-60' : ''}`}>
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-semibold shrink-0 ${
              step === 2
                ? 'border-[#6366F1] bg-[#6366F1] text-white'
                : step > 2
                  ? 'border-[#6366F1] bg-[#6366F1] text-white'
                  : !canShowStep2
                    ? 'border-[#222225] bg-[#000] text-[#71717a] opacity-60'
                    : 'border-[#222225] bg-[#111113] text-[#A1A1AA]'
            }`}
            aria-current={step === 2 ? 'step' : undefined}
          >
            {step > 2 ? '✓' : '2'}
          </span>
          <span className={`text-center ${step === 2 ? 'text-[#FAFAFA] font-medium' : 'text-[#A1A1AA]'}`}>Pick version</span>
        </div>
        <div className={`h-px flex-1 mx-1 sm:mx-2 ${step > 2 ? 'bg-[#6366F1]' : 'bg-[#222225]'}`} aria-hidden="true" />
        <div className={`flex flex-col items-center gap-1 flex-1 min-w-0 ${!canShowStep3 && step < 3 ? 'opacity-60' : ''}`}>
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-semibold shrink-0 ${
              step === 3
                ? 'border-[#6366F1] bg-[#6366F1] text-white'
                : step > 3
                  ? 'border-[#6366F1] bg-[#6366F1] text-white'
                  : !canShowStep3
                    ? 'border-[#222225] bg-[#000] text-[#71717a] opacity-60'
                    : 'border-[#222225] bg-[#111113] text-[#A1A1AA]'
            }`}
            aria-current={step === 3 ? 'step' : undefined}
          >
            {step > 3 ? '✓' : '3'}
          </span>
          <span className={`text-center ${step === 3 ? 'text-[#FAFAFA] font-medium' : 'text-[#A1A1AA]'}`}>Sizing</span>
        </div>
        <div className={`h-px flex-1 mx-1 sm:mx-2 ${step > 3 ? 'bg-[#6366F1]' : 'bg-[#222225]'}`} aria-hidden="true" />
        <div className={`flex flex-col items-center gap-1 flex-1 min-w-0 ${!canShowStep4 && step < 4 ? 'opacity-60' : ''}`}>
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-semibold shrink-0 ${
              step === 4
                ? 'border-[#6366F1] bg-[#6366F1] text-white'
                : step > 4
                  ? 'border-[#6366F1] bg-[#6366F1] text-white'
                  : !canShowStep4
                    ? 'border-[#222225] bg-[#000] text-[#71717a] opacity-60'
                    : 'border-[#222225] bg-[#111113] text-[#A1A1AA]'
            }`}
            aria-current={step === 4 ? 'step' : undefined}
          >
            {step > 4 ? '✓' : '4'}
          </span>
          <span className={`text-center ${step === 4 ? 'text-[#FAFAFA] font-medium' : 'text-[#A1A1AA]'}`}>Deploy</span>
        </div>
        {canShowStep4 ? <span className="ml-2 hidden text-[#22c55e] sm:inline">✓ validated</span> : null}
      </div>

      {/* Status distill — two-tier */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium tracking-wide text-[#A1A1AA]">Deployment state machine — creating → provisioning → loading → ready + idle branch</p>
          <div className="flex min-h-[20px] items-center gap-2 font-mono text-xs" aria-live="polite" aria-atomic="true">
            <span
              className={`inline-flex items-center gap-1.5 ${isPolling ? 'text-[#6366F1]' : 'invisible'} motion-safe:transition-opacity motion-reduce:transition-none`}
              role="status"
              aria-hidden={!isPolling}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#6366F1] motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
              polling <span aria-hidden="true">·</span> {DEPLOYMENT_POLL_MS / 1000}s
            </span>
            <span className="sr-only">{isPolling ? `Polling every ${DEPLOYMENT_POLL_MS / 1000} seconds` : 'Idle'}</span>
          </div>
        </div>

        {/* Main flow row: 4 cells in single row, highlighted when count>0 */}
        <div className="grid grid-cols-4 gap-px bg-[#222225] border border-[#222225] rounded-none overflow-hidden">
          {MAIN_FLOW.map((s) => {
            const cnt = stateCounts[s] ?? 0
            const present = cnt > 0
            return (
              <div
                key={s}
                className={`relative p-3 ${present ? 'bg-[#6366F1]/15 ring-1 ring-inset ring-[#6366F1]/30 opacity-100' : 'bg-[#000] opacity-60'}`}
                aria-label={`${s} ${cnt} deployments`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-mono text-xs font-semibold tracking-tight ${present ? 'text-white' : 'text-[#A1A1AA]'}`}>{s}</span>
                  {cnt > 0 ? <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#6366F1] px-1.5 font-mono text-xs font-bold text-white tabular-nums">{cnt}</span> : <span className="font-mono text-xs text-[#71717a]">0</span>}
                </div>
                <p className={`mt-1 font-mono text-xs leading-4 ${present ? 'text-[#FAFAFA]' : 'text-[#71717a]'}`}>{STATE_DESCRIPTIONS[s]}</p>
                <span className="mt-2 inline-flex">
                  <Badge variant={stateBadge(s) as never} className="font-mono text-xs">{s}</Badge>
                </span>
              </div>
            )
          })}
        </div>
        {/* connector arrows between main cells - visual hint */}
        <div className="hidden grid-cols-4 gap-px px-1 font-mono text-xs text-[#6366F1] sm:grid" aria-hidden="true">
          <span className="text-center">↓</span>
          <span className="text-center">→</span>
          <span className="text-center">→</span>
          <span className="text-center">→ ready</span>
        </div>
        <div className="flex items-center gap-1 font-mono text-xs text-[#6366F1] sm:hidden" aria-hidden="true">
          <span>creating</span><span>→</span><span>provisioning</span><span>→</span><span>loading</span><span>→</span><span>ready</span>
        </div>

        {/* Idle branch row: muted secondary */}
        <div className="border border-[#222225] bg-[#000] p-2">
          <div className="flex items-center gap-2 font-mono text-xs text-[#71717a]">
            <span aria-hidden="true">└─</span>
            <span>idle branch</span>
            <span className="text-[#A1A1AA]" aria-hidden="true">·</span>
            <span className="text-[#A1A1AA]">autoscale</span>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-px bg-[#222225] border border-[#222225] rounded-none overflow-hidden">
            {IDLE_BRANCH.map((s) => {
              const cnt = stateCounts[s] ?? 0
              const present = cnt > 0
              return (
                <div key={s} className={`px-3 py-2 ${present ? 'bg-[#6366F1]/15 ring-1 ring-inset ring-[#6366F1]/30 opacity-100' : 'bg-[#000] opacity-60'}`}>
                  <div className="flex items-center justify-between gap-1">
                    <span className={`font-mono text-xs font-medium tracking-tight ${present ? 'text-white font-bold' : 'text-[#71717a]'}`}>{s}</span>
                    <span className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-xs tabular-nums ${present ? 'bg-[#6366F1] text-white font-bold' : 'bg-[#222225] text-[#71717a]'}`}>{cnt}</span>
                  </div>
                  <p className={`mt-0.5 font-mono text-xs leading-4 ${present ? 'text-[#FAFAFA]' : 'text-[#71717a]'}`}>{STATE_DESCRIPTIONS[s]}</p>
                  <span className="mt-1 inline-flex">
                    <Badge variant={stateBadge(s) as never} className="font-mono text-xs scale-90 origin-left">{s}</Badge>
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {/* AUX row collapsed: pills + glossary */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-[#71717a]">aux</span>
          {AUX_STATES.map((s) => {
            const cnt = stateCounts[s] ?? 0
            const present = cnt > 0
            return (
              <span key={s} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-xs ${present ? 'border-[#6366F1] bg-[#6366F1]/15 text-[#6366F1]' : 'border-[#222225] bg-[#111113] text-[#A1A1AA] opacity-70'}`}>
                <Badge variant={stateBadge(s) as never} className="font-mono text-xs scale-90">{s}</Badge>
                <span className="tabular-nums">{cnt}</span>
                <span className="hidden sm:inline text-[#71717a]">{STATE_DESCRIPTIONS[s]}</span>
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
            {glossaryOpen ? 'Hide glossary' : 'Full glossary'}
          </Button>
        </div>
        {glossaryOpen ? (
          <div id="deploy-glossary" className="space-y-2 border border-[#222225] bg-[#111113] p-3">
            <p className="font-mono text-xs font-medium text-[#FAFAFA]">Full glossary — 9 states</p>
            <BlueprintGrid className="gap-px bg-[#222225] rounded-none overflow-hidden" cols={2}>
              {([...MAIN_FLOW, ...IDLE_BRANCH, ...AUX_STATES] as const).map((s, idx) => {
                const n = String(idx + 1).padStart(2, '0')
                return (
                  <NumberedRow
                    key={s}
                    num={n}
                    title={s}
                    description={STATE_DESCRIPTIONS[s]}
                    className="focus-visible:ring-[#6366F1]"
                  >
                    <span className="mt-1 inline-flex items-center gap-2">
                      <Badge variant={stateBadge(s) as never} className="font-mono text-xs">{s}</Badge>
                      <span className="font-mono text-xs tabular-nums text-[#A1A1AA]">{stateCounts[s] ?? 0}</span>
                    </span>
                  </NumberedRow>
                )
              })}
            </BlueprintGrid>
          </div>
        ) : null}
        <p className="font-mono text-xs text-[#A1A1AA]">Polling every {DEPLOYMENT_POLL_MS / 1000}s while in creating, provisioning, loading, cold_starting, scaling_down — indicator reserves layout to avoid shift.</p>
      </div>

      {expertMode ? (
        <>
          {/* Expert flat form — original grid md:grid-cols-4 */}
          <Card>
            <CardHeader>
              <CardTitle>1 <span aria-hidden="true">·</span> Sizing Plan</CardTitle>
              <CardDescription>Preview resource requirements and cost before deploying.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="dep-modelId">modelId</Label>
                  <div className="flex gap-2">
                    <Input id="dep-modelId" value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); setPlan(null); }} placeholder="select or paste" className="flex-1 font-mono text-xs" />
                    <Select value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); setPlan(null); }} className="w-36 shrink-0 font-mono text-xs" aria-label="Select model">
                      <option value="">{modelsQ.isLoading ? 'Loading…' : '— select —'}</option>
                      {models.map((m) => {
                        const mr = m as unknown as Record<string, unknown>
                        return <option key={String(mr.id ?? mr.name ?? '')} value={String(mr.id ?? '')}>{String(mr.name ?? String(mr.id ?? '—'))} <span aria-hidden="true">·</span> {shortId(mr.id)}</option>
                      })}
                    </Select>
                  </div>
                  <span className="block text-xs leading-none text-[#A1A1AA]">Required</span>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dep-versionId">Version</Label>
                  <div className="flex gap-2">
                    <Input id="dep-versionId" value={versionId} onChange={(e) => setVersionId(e.target.value)} placeholder="available version" className="flex-1 font-mono text-xs" disabled={!modelId} />
                    <Select value={versionId} onChange={(e) => setVersionId(e.target.value)} className="w-36 shrink-0 font-mono text-xs" disabled={!modelId || versionsQ.isLoading} aria-label="Select version">
                      <option value="">{!modelId ? '— pick model first —' : versionsQ.isLoading ? 'Loading…' : availableVersions.length ? '— available —' : 'No available versions'}</option>
                      {availableVersions.map((v) => {
                        const vr = v as unknown as Record<string, unknown>
                        return <option key={String(vr.id ?? '')} value={String(vr.id ?? '')}>{shortId(vr.id)} <span aria-hidden="true">·</span> {String(vr.lifecycleState ?? '—')}</option>
                      })}
                      {versions.filter((v) => String((v as unknown as Record<string, unknown>).lifecycleState) !== 'available' && (v as unknown as Record<string, unknown>).lifecycleState).length > 0 ? (
                        <optgroup label="other states">
                          {versions.filter((v) => String((v as unknown as Record<string, unknown>).lifecycleState) !== 'available').map((v) => {
                            const vr = v as unknown as Record<string, unknown>
                            return <option key={String(vr.id ?? '')} value={String(vr.id ?? '')}>{shortId(vr.id)} <span aria-hidden="true">·</span> {String(vr.lifecycleState ?? '—')}</option>
                          })}
                        </optgroup>
                      ) : null}
                    </Select>
                  </div>
                  <span className="block text-xs leading-none text-[#A1A1AA]">Required <span aria-hidden="true">·</span> Available versions only</span>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sizing-gpuType">GPU Type</Label>
                  <Select id="sizing-gpuType" value={effectiveGpuType} onChange={(e) => setGpuType(e.target.value)}>
                    {gpus.length === 0 ? <option value="">{catalogQ.isLoading ? 'Loading catalog…' : 'No GPU catalog'}</option> : null}
                    {gpus.map((g) => {
                      const gr = g as unknown as Record<string, unknown>
                      return <option key={String(gr.id ?? '')} value={String(gr.id ?? '')}>{String(gr.id ?? '—')} <span aria-hidden="true">·</span> {String(gr.vramMb ?? '—')}MB ¥{String(gr.pricePerSecondCny ?? '?')}/s</option>
                    })}
                  </Select>
                  <span className="block text-xs leading-none text-[#A1A1AA]">Available GPU types</span>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sizing-gpuCount">GPU Count</Label>
                  <Select id="sizing-gpuCount" value={String(gpuCount)} onChange={(e) => setGpuCount(Number(e.target.value))}>
                    {[1, 2, 4, 8].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </Select>
                  <span className="block text-xs leading-none text-[#A1A1AA]">Select count</span>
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
                  {planLoading ? 'Fetching…' : 'Preview resources'}
                </Button>
                <Button size="sm" variant="outline" onClick={() => catalogQ.refetch()}>Refresh</Button>
                {!plan ? <span className="inline-flex items-center text-xs text-[#A1A1AA]">Preview resources before deploying</span> : null}
              </div>

              {plan && (
                <div className="space-y-2 rounded-none border border-[#222225] bg-[#111113] p-4">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#FAFAFA]">
                    <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#6366F1] motion-safe:animate-pulse motion-reduce:animate-none" />{plan.gpuType}×{plan.gpuCount}</span>
                    <span className="text-[#A1A1AA]">tp:{plan.tensorParallelSize}</span>
                    <span className="text-[#A1A1AA]">pp:{plan.pipelineParallelSize}</span>
                    <span className="text-[#A1A1AA]" aria-hidden="true">·</span>
                    <span>¥{plan.costPreview?.pricePerSecondCny ?? '?'} /s</span>
                    {plan.costPreview?.pricePerHourCny != null && (
                      <span className="text-[#A1A1AA]">¥{plan.costPreview.pricePerHourCny}/h</span>
                    )}
                    <span className="rounded-full bg-[#22c55e] px-2 py-0.5 font-mono text-xs font-semibold text-white">validated</span>
                  </div>
                  <div className="text-xs leading-5 text-[#A1A1AA]">Deployment will use the planned resources. Ensure VRAM meets requirements.</div>
                </div>
              )}

              {!plan && modelId.trim() && versionId.trim() && effectiveGpuType ? (
                <div className="flex flex-wrap items-center gap-2 border-t border-[#222225] pt-3">
                  <span className="text-xs text-[#A1A1AA]">Advanced</span>
                  <Button size="sm" variant="outline" onClick={() => create.mutate()} loading={create.isPending} className="font-mono text-xs">
                    Skip preview — deploy directly
                  </Button>
                  <span className="text-xs text-[#A1A1AA] max-w-[50ch]">Validates server-side; may fail with INSUFFICIENT_VRAM. Use sizing/validate-override if needed.</span>
                </div>
              ) : null}

              {planErr && <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">{planErr}</div>}
              {catalogQ.isError && (
                <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">
                  {catalogQ.error instanceof Error ? catalogQ.error.message : 'Failed to load GPU catalog'}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className={!plan ? 'opacity-80' : undefined}>
            <CardHeader>
              <CardTitle>2 <span aria-hidden="true">·</span> Deploy</CardTitle>
              <CardDescription>Configure and launch your deployment — uses validated plan.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="dep-name">Deployment name</Label>
                  <Input id="dep-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="my-deployment" />
                  <span className="block text-xs leading-none text-[#A1A1AA]">Used as model name for inference</span>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dep-idle">Idle timeout (seconds)</Label>
                  <Input id="dep-idle" type="number" min={60} max={3600} value={String(idleTimeout)} onChange={(e) => setIdleTimeout(Number(e.target.value) || 300)} />
                  <span className="block font-mono text-xs leading-4 text-[#A1A1AA]">闲时 $0 · scaled_to_zero 不计费 — auto-scales to zero after {idleTimeout}s</span>
                </div>
                <div className="space-y-1.5">
                  <Label>Planned resources</Label>
                  <div className="flex items-center gap-2 rounded-none border border-[#222225] bg-[#111113] px-3 py-2.5 font-mono text-xs">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#6366F1] motion-safe:animate-pulse motion-reduce:animate-none" />
                      {plan ? `${plan.gpuType}×${plan.gpuCount} · TP:${plan.tensorParallelSize} PP:${plan.pipelineParallelSize} · ¥${plan.costPreview?.pricePerSecondCny}/s` : `${effectiveGpuType || '—'}×${gpuCount} · Manual`}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="ml-auto h-6 px-2 font-mono text-xs"
                      onClick={() => {
                        document.getElementById('sizing-gpuType')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                        document.getElementById('sizing-gpuType')?.focus()
                      }}
                    >
                      Edit
                    </Button>
                  </div>
                  <span className="block text-xs leading-none text-[#A1A1AA]">{plan ? `Planned: ${plan.gpuType}×${plan.gpuCount}` : 'Preview required'}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant={plan ? 'default' : 'outline'}
                  onClick={() => create.mutate()}
                  loading={create.isPending}
                  disabled={!modelId.trim() || !versionId.trim() || !effectiveGpuType || !plan}
                  title={!plan ? 'Preview resources first — validated plan required' : undefined}
                  aria-describedby={!plan ? 'deploy-help' : undefined}
                >
                  {plan ? 'Deploy' : 'Deploy — needs preview'}
                </Button>
                {!plan ? <span id="deploy-help" className="sr-only">Validated sizing plan required before deploy</span> : null}
                {!plan ? <span className="font-mono text-xs text-[#A1A1AA]">Validated sizing required</span> : null}
                <Button size="sm" variant="ghost" onClick={() => list.refetch()}>Refresh</Button>
              </div>

              {deployErr && <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">{deployErr}</div>}
              {create.isSuccess && <div role="status" aria-live="polite" className="rounded-none border border-[#222225] bg-[#111113] p-3 text-xs text-[#FAFAFA]">Deployed — status will update automatically</div>}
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
                  <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold ${step === 1 ? 'border-[#6366F1] bg-[#6366F1] text-white' : modelId ? 'border-[#22c55e] bg-[#22c55e] text-white' : 'border-[#222225] bg-[#111113] text-[#A1A1AA]'}`} aria-hidden="true">1</span>
                  <CardTitle>Pick model</CardTitle>
                </div>
                {modelId ? <Badge variant="secondary" className="font-mono text-xs">{shortId(modelId)}</Badge> : null}
              </div>
              <CardDescription>Select a model — cards show name, shortId and lifecycle.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {modelsQ.isLoading ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {[0,1,2,3].map((i) => <div key={i} className="h-20 rounded-none border border-[#222225] bg-[#111113] motion-safe:animate-pulse" aria-hidden="true" />)}
                </div>
              ) : models.length === 0 ? (
                <div className="rounded-none border border-dashed border-[#222225] bg-[#000] p-6 text-center">
                  <p className="font-mono text-xs text-[#A1A1AA]">No models yet — create a model first.</p>
                  <Link to="/models" className="mt-2 inline-flex font-mono text-xs text-[#6366F1] hover:text-[#6366F1]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">Go to Models →</Link>
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Select model">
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
                        className={`flex flex-col rounded-none border p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] cursor-pointer motion-reduce:transition-none ${isSelected ? 'border-[#6366F1] bg-[#111113] ring-2 ring-[#6366F1] ring-offset-2 ring-offset-[#000]' : 'border-[#222225] bg-[#111113] hover:border-[#3f3f46] hover:bg-[#0a0a0a]'}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-sm font-medium leading-none text-[#FAFAFA] truncate">{String(mr.name ?? id)}</span>
                          <Badge variant={stateBadge(String(mr.lifecycleState ?? 'secondary')) as never} className="shrink-0 font-mono text-xs">{String(mr.lifecycleState ?? '—')}</Badge>
                        </div>
                        <div className="mt-1 flex items-center gap-2 font-mono text-xs text-[#A1A1AA]">
                          <span>{shortId(id)}</span>
                          <span aria-hidden="true">·</span>
                          <CopyableId id={mr.id} />
                        </div>
                        {selectedModel && isSelected ? <span className="mt-2 inline-flex rounded-full bg-[#6366F1] px-2 py-0.5 font-mono text-xs font-semibold text-white">selected</span> : null}
                        <span className="mt-3 inline-flex w-full items-center justify-center rounded-full border border-[#222225] bg-[#000] px-4 py-1.5 font-mono text-xs font-medium text-[#FAFAFA] group-hover:border-[#3f3f46] group-hover:bg-[#0a0a0a]" aria-hidden="true">
                          选择此模型 →
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
              {modelsQ.isError ? <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">{modelsQ.error instanceof Error ? modelsQ.error.message : 'Failed to load models'}</div> : null}
              {/* Expert hidden original controls */}
              <details className="rounded-none border border-[#222225] bg-[#000] px-3 py-2">
                <summary className="cursor-pointer list-none font-mono text-xs text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">Expert: modelId input + select</summary>
                <div className="mt-3 flex gap-2">
                  <Input value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); setPlan(null); if (e.target.value) setStep(2); else setStep(1); }} placeholder="select or paste" className="flex-1 font-mono text-xs" aria-label="Expert modelId" />
                  <Select value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); setPlan(null); if (e.target.value) setStep(2); else setStep(1); }} className="w-36 shrink-0 font-mono text-xs" aria-label="Select model">
                    <option value="">{modelsQ.isLoading ? 'Loading…' : '— select —'}</option>
                    {models.map((m) => {
                      const mr = m as unknown as Record<string, unknown>
                      return <option key={String(mr.id ?? mr.name ?? '')} value={String(mr.id ?? '')}>{String(mr.name ?? String(mr.id ?? '—'))} <span aria-hidden="true">·</span> {shortId(mr.id)}</option>
                    })}
                  </Select>
                </div>
              </details>
              {modelId && canShowStep2 ? (
                <div className="flex justify-end">
                  <Button size="sm" variant="ghost" onClick={() => setStep(2)} className="font-mono text-xs">Next → Pick version</Button>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Wizard step 2: Pick version */}
          <Card id="deploy-step-2" className={!canShowStep2 ? 'opacity-60' : step === 2 ? 'border-[#6366F1]/30' : undefined} aria-disabled={!canShowStep2}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold ${!canShowStep2 ? 'border-[#222225] bg-[#000] text-[#71717a]' : step === 2 ? 'border-[#6366F1] bg-[#6366F1] text-white' : versionId ? 'border-[#22c55e] bg-[#22c55e] text-white' : 'border-[#222225] bg-[#111113] text-[#A1A1AA]'}`} aria-hidden="true">2</span>
                  <CardTitle>Pick version</CardTitle>
                </div>
                {versionId ? <Badge variant="secondary" className="font-mono text-xs">{shortId(versionId)}</Badge> : null}
              </div>
              <CardDescription>Available versions only — chips + search filter.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {!canShowStep2 ? (
                <p className="font-mono text-xs text-[#71717a]">Select a model to load versions.</p>
              ) : versionsQ.isLoading ? (
                <div className="flex flex-wrap gap-2">
                  {[0,1,2].map((i) => <span key={i} className="h-7 w-20 rounded-full border border-[#222225] bg-[#111113] motion-safe:animate-pulse" aria-hidden="true" />)}
                </div>
              ) : availableVersions.length === 0 ? (
                <div className="rounded-none border border-dashed border-[#222225] bg-[#000] p-4 text-center">
                  <p className="font-mono text-xs text-[#A1A1AA]">No available versions for this model.</p>
                </div>
              ) : (
                <>
                  <div className="flex gap-2">
                    <Input value={versionFilter} onChange={(e) => setVersionFilter(e.target.value)} placeholder="filter versions by id or tag" className="max-w-sm font-mono text-xs" aria-label="Filter versions" disabled={!canShowStep2} />
                    {versionFilter ? <Button size="sm" variant="ghost" onClick={() => setVersionFilter('')} className="font-mono text-xs">Clear</Button> : null}
                  </div>
                  <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Select version">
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
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] disabled:opacity-50 disabled:pointer-events-none motion-reduce:transition-none ${isSelected ? 'border-[#6366F1] bg-[#6366F1] text-white' : 'border-[#222225] bg-[#111113] text-[#A1A1AA] hover:border-[#3f3f46] hover:bg-[#0a0a0a] hover:text-[#FAFAFA]'}`}
                        >
                          <span>{shortId(id)}</span>
                          {vr.tag ? <span className={`rounded-full px-1.5 py-0.5 text-xs ${isSelected ? 'bg-[#FAFAFA]/20 text-white' : 'bg-[#222225] text-[#A1A1AA]'}`}>{String(vr.tag)}</span> : null}
                          <span className={`h-1.5 w-1.5 rounded-full ${isSelected ? 'bg-[#FAFAFA]' : 'bg-[#22c55e]'}`} aria-hidden="true" />
                        </button>
                      )
                    })}
                  </div>
                  {filteredAvailableVersions.length === 0 ? <p className="font-mono text-xs text-[#A1A1AA]">No versions match filter “{versionFilter}”.</p> : null}
                  <p className="font-mono text-xs leading-none text-[#A1A1AA]">Available versions only</p>
                </>
              )}
              {versionsQ.isError ? <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">{versionsQ.error instanceof Error ? versionsQ.error.message : 'Failed to load versions'}</div> : null}
              <details className="rounded-none border border-[#222225] bg-[#000] px-3 py-2">
                <summary className="cursor-pointer list-none font-mono text-xs text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">Expert: version input + select</summary>
                <div className="mt-3 flex gap-2">
                  <Input value={versionId} onChange={(e) => setVersionId(e.target.value)} placeholder="available version" className="flex-1 font-mono text-xs" disabled={!modelId} aria-label="Expert versionId" />
                  <Select value={versionId} onChange={(e) => setVersionId(e.target.value)} className="w-36 shrink-0 font-mono text-xs" disabled={!modelId || versionsQ.isLoading} aria-label="Select version">
                    <option value="">{!modelId ? '— pick model first —' : versionsQ.isLoading ? 'Loading…' : availableVersions.length ? '— available —' : 'No available versions'}</option>
                    {availableVersions.map((v) => {
                      const vr = v as unknown as Record<string, unknown>
                      return <option key={String(vr.id ?? '')} value={String(vr.id ?? '')}>{shortId(vr.id)} <span aria-hidden="true">·</span> {String(vr.lifecycleState ?? '—')}</option>
                    })}
                  </Select>
                </div>
              </details>
              {versionId && canShowStep3 ? (
                <div className="flex justify-end">
                  <Button size="sm" variant="ghost" onClick={() => setStep(3)} className="font-mono text-xs">Next → Sizing</Button>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Wizard step 3: Sizing preview */}
          <Card id="deploy-step-3" className={!canShowStep3 ? 'opacity-60' : step === 3 ? 'border-[#6366F1]/30' : undefined} aria-disabled={!canShowStep3}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold ${!canShowStep3 ? 'border-[#222225] bg-[#000] text-[#71717a]' : step === 3 ? 'border-[#6366F1] bg-[#6366F1] text-white' : plan ? 'border-[#22c55e] bg-[#22c55e] text-white' : 'border-[#222225] bg-[#111113] text-[#A1A1AA]'}`} aria-hidden="true">3</span>
                  <CardTitle>Sizing preview</CardTitle>
                </div>
                {plan ? <span className="rounded-full bg-[#22c55e] px-2 py-0.5 font-mono text-xs font-semibold text-white">validated</span> : null}
              </div>
              <CardDescription>Read-only plan — Preview resources before deploying.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!canShowStep3 ? (
                <p className="font-mono text-xs text-[#71717a]">Pick a model and version to preview sizing.</p>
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
                      {planLoading ? 'Fetching…' : 'Preview resources'}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => catalogQ.refetch()}>Refresh</Button>
                    {!plan ? <span className="inline-flex items-center font-mono text-xs text-[#A1A1AA]">Preview resources before deploying</span> : <span className="inline-flex items-center font-mono text-xs text-[#22c55e]">Hint: validated — continue to Deploy ↓</span>}
                  </div>

                  {plan ? (
                    <div className="space-y-2 rounded-none border border-[#222225] bg-[#111113] p-4">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#FAFAFA]">
                        <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#6366F1] motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />{plan.gpuType}×{plan.gpuCount}</span>
                        <span className="text-[#A1A1AA]">tp:{plan.tensorParallelSize}</span>
                        <span className="text-[#A1A1AA]">pp:{plan.pipelineParallelSize}</span>
                        <span className="text-[#A1A1AA]" aria-hidden="true">·</span>
                        <span>¥{plan.costPreview?.pricePerSecondCny ?? '?'} /s</span>
                        {plan.costPreview?.pricePerHourCny != null && (
                          <span className="text-[#A1A1AA]">¥{plan.costPreview.pricePerHourCny}/h</span>
                        )}
                        <span className="rounded-full bg-[#22c55e] px-2 py-0.5 font-mono text-xs font-semibold text-white">validated</span>
                      </div>
                      <div className="font-mono text-xs leading-5 text-[#A1A1AA]">Deployment will use the planned resources. Ensure VRAM meets requirements.</div>
                    </div>
                  ) : null}

                  {/* Keep gpu selectors visible for transparency but not primary - hidden unless plan or expert? Show read-only after plan, else selectors enabled */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="sizing-gpuType">GPU Type</Label>
                      <Select id="sizing-gpuType" value={effectiveGpuType} onChange={(e) => setGpuType(e.target.value)} disabled={!canShowStep3}>
                        {gpus.length === 0 ? <option value="">{catalogQ.isLoading ? 'Loading catalog…' : 'No GPU catalog'}</option> : null}
                        {gpus.map((g) => {
                          const gr = g as unknown as Record<string, unknown>
                          return <option key={String(gr.id ?? '')} value={String(gr.id ?? '')}>{String(gr.id ?? '—')} <span aria-hidden="true">·</span> {String(gr.vramMb ?? '—')}MB ¥{String(gr.pricePerSecondCny ?? '?')}/s</option>
                        })}
                      </Select>
                      <span className="block text-xs leading-none text-[#A1A1AA]">Available GPU types</span>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="sizing-gpuCount">GPU Count</Label>
                      <Select id="sizing-gpuCount" value={String(gpuCount)} onChange={(e) => setGpuCount(Number(e.target.value))} disabled={!canShowStep3}>
                        {[1, 2, 4, 8].map((n) => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </Select>
                      <span className="block text-xs leading-none text-[#A1A1AA]">Select count</span>
                    </div>
                  </div>

                  {plan && (
                    <div className="flex justify-end">
                      <Button size="sm" variant="outline" onClick={() => setStep(4)} className="font-mono text-xs">Continue to Deploy →</Button>
                    </div>
                  )}

                  {/* Skip preview as ghost under Expert only */}
                  {expertMode && !plan && modelId.trim() && versionId.trim() && effectiveGpuType ? (
                    <div className="flex flex-wrap items-center gap-2 border-t border-[#222225] pt-3">
                      <span className="text-xs text-[#A1A1AA]">Advanced</span>
                      <Button size="sm" variant="ghost" onClick={() => create.mutate()} loading={create.isPending} className="font-mono text-xs border border-[#222225]">
                        Skip preview — deploy directly
                      </Button>
                      <span className="text-xs text-[#A1A1AA] max-w-[50ch]">Validates server-side; may fail with INSUFFICIENT_VRAM. Use sizing/validate-override if needed.</span>
                    </div>
                  ) : null}
                  {!expertMode && !plan && modelId.trim() && versionId.trim() ? (
                    <p className="font-mono text-xs text-[#71717a]">Expert skip available in Expert mode.</p>
                  ) : null}

                  {planErr && <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">{planErr}</div>}
                  {catalogQ.isError && (
                    <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">
                      {catalogQ.error instanceof Error ? catalogQ.error.message : 'Failed to load GPU catalog'}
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
                <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold ${!canShowStep4 ? 'border-[#222225] bg-[#000] text-[#71717a]' : step === 4 ? 'border-[#6366F1] bg-[#6366F1] text-white' : 'border-[#222225] bg-[#111113] text-[#A1A1AA]'}`} aria-hidden="true">4</span>
                <CardTitle>Deploy config</CardTitle>
              </div>
              <CardDescription>Configure name & idle timeout — uses validated plan.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!canShowStep4 ? (
                <div className="rounded-none border border-dashed border-[#222225] bg-[#000] p-4">
                  <p className="font-mono text-xs text-[#A1A1AA]">Validated sizing required — complete Preview resources in step 3.</p>
                </div>
              ) : null}
              <div className={`grid gap-3 md:grid-cols-3 ${!canShowStep4 ? 'pointer-events-none opacity-50' : ''}`}>
                <div className="space-y-1.5">
                  <Label htmlFor="dep-name">Deployment name</Label>
                  <Input id="dep-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="my-deployment" disabled={!canShowStep4} />
                  <span className="block text-xs leading-none text-[#A1A1AA]">Used as model name for inference</span>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dep-idle">Idle timeout (seconds)</Label>
                  <Input id="dep-idle" type="number" min={60} max={3600} value={String(idleTimeout)} onChange={(e) => setIdleTimeout(Number(e.target.value) || 300)} disabled={!canShowStep4} />
                  <span className="block font-mono text-xs leading-4 text-[#A1A1AA]">闲时 $0 · scaled_to_zero 不计费 — auto-scales to zero after {idleTimeout}s</span>
                </div>
                <div className="space-y-1.5">
                  <Label>Planned resources</Label>
                  <div className="flex items-center gap-2 rounded-none border border-[#222225] bg-[#111113] px-3 py-2.5 font-mono text-xs">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#6366F1] motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                      <span className="truncate">{plan ? `${plan.gpuType}×${plan.gpuCount} · TP:${plan.tensorParallelSize} PP:${plan.pipelineParallelSize} · ¥${plan.costPreview?.pricePerSecondCny}/s` : `${effectiveGpuType || '—'}×${gpuCount} · Manual`}</span>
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
                    >
                      Edit
                    </Button>
                  </div>
                  <span className="block text-xs leading-none text-[#A1A1AA]">{plan ? `Planned: ${plan.gpuType}×${plan.gpuCount}` : 'Preview required'}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant={plan ? 'default' : 'outline'}
                  onClick={() => create.mutate()}
                  loading={create.isPending}
                  disabled={!modelId.trim() || !versionId.trim() || !effectiveGpuType || !plan}
                  title={!plan ? 'Preview resources first — validated plan required' : undefined}
                  aria-describedby={!plan ? 'deploy-help' : undefined}
                >
                  {plan ? 'Deploy' : 'Deploy — needs preview'}
                </Button>
                {!plan ? <span id="deploy-help" className="sr-only">Validated sizing plan required before deploy</span> : null}
                {!plan ? <span className="font-mono text-xs text-[#A1A1AA]">Validated sizing required</span> : null}
                <Button size="sm" variant="ghost" onClick={() => list.refetch()}>Refresh</Button>
              </div>

              {deployErr && <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">{deployErr}</div>}
              {create.isSuccess && <div role="status" aria-live="polite" className="rounded-none border border-[#222225] bg-[#111113] p-3 text-xs text-[#FAFAFA]">Deployed — status will update automatically</div>}
              {planErr && !plan ? <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">{planErr}</div> : null}
            </CardContent>
          </Card>
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Deployments</CardTitle>
          <CardDescription>Your deployments — status updates automatically.</CardDescription>
        </CardHeader>
        <CardContent>
          {list.isLoading ? (
            <ListSkeleton count={3} />
          ) : list.isError ? (
            <ListError message={list.error instanceof Error ? list.error.message : 'Failed to load deployments'} onRetry={() => list.refetch()} />
          ) : deployments.length === 0 ? (
            <ListEmpty
              variant="empty"
              illustration="deployments"
              title="暂无部署 · No deployments yet"
              description="先完成资源预估（Sizing Plan），再发布为在线服务。需要一个 available 的模型版本。"
              action={
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 rounded-full px-5 text-sm font-medium"
                  onClick={() => {
                    document.getElementById('deploy-step-1')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                    document.getElementById('deploy-step-3')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                    document.getElementById('sizing-gpuType')?.focus()
                  }}
                >
                  去预估并部署 · Sizing & Deploy
                </Button>
              }
            />
          ) : (
            <div className="space-y-2 motion-list">
              {deployments.map((d) => {
                const dr = d as unknown as Record<string, unknown>
                const dState = String(dr.state ?? 'unknown')
                const polling = !!POLLING_STATES[dState]
                const nameStr = String(dr.name ?? String(dr.id ?? '—'))
                const idStr = String(dr.id ?? '')
                return (
                  <ListRow
                    key={String(dr.id ?? dr.name ?? '')}
                    id={String(dr.id ?? '')}
                    title={nameStr}
                    badgeLabel={dState}
                    primarySpec={`${String(dr.gpuType ?? '—')}×${String(dr.gpuCount ?? '—')}${polling ? ' · polling' : ''}`}
                    createdAt={dr.createdAt}
                    href={`/deployments/${String(dr.id ?? '')}`}
                    ariaLabel={`${nameStr} ${dState} ${String(dr.gpuType ?? '')}×${String(dr.gpuCount ?? '')}`}
                    expandContent={
                      <div className="space-y-2 font-mono text-xs">
                        <div className="flex items-center gap-2">
                          <span>version</span>
                          <CopyableId id={dr.versionId} />
                          <span aria-hidden="true">·</span>
                          <span>idle {String(dr.idleTimeoutSeconds ?? '—')}s</span>
                        </div>
                        {dr.endpointUrl ? <div className="truncate">endpoint {String(dr.endpointUrl)}</div> : <div className="text-[#A1A1AA]">no endpoint yet</div>}
                        <div className="flex flex-wrap gap-3 border-t border-[#222225] pt-2">
                          <Link to={`/billing?deployment=${encodeURIComponent(nameStr)}`} className="inline-flex items-center gap-1 font-mono text-xs text-[#6366F1] hover:text-[#6366F1]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">View billing →</Link>
                          <Link to={`/observability?deploymentId=${encodeURIComponent(idStr)}`} className="inline-flex items-center gap-1 font-mono text-xs text-[#6366F1] hover:text-[#6366F1]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">View logs →</Link>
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
    </div>
  )
}
