import { useState, useMemo, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { shortId } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { formatPrice, formatCount } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { PageHeader } from '@/components/PageHeader'
import { BlueprintShell, BlueprintGrid, BlueprintGridCell, NumberedRow } from '@/components/blueprint'
import { QuantizePanel } from '@/components/QuantizePanel'
import type { TrainingJob, Dataset, Model, ModelVersion, GpuType } from '@/types/api'
import { TRAINING_POLL_MS } from '@/lib/constants'
import { useTranslation } from 'react-i18next'

const ACTIVE_TRAINING_STATES: Record<string, true> = {
  queued: true,
  provisioning: true,
  initializing: true,
  running: true,
  checkpointing: true,
  finalizing: true,
  cancelling: true,
}

const ACTIVE_STATES: TrainingJob['state'][] = [
  'queued',
  'provisioning',
  'initializing',
  'running',
  'checkpointing',
  'finalizing',
  'cancelling',
]
const TERMINAL_STATES: TrainingJob['state'][] = ['completed', 'failed', 'cancelled']

const METHOD_TITLES: Record<string, string> = {
  sft: 'Supervised fine-tune',
  dpo: 'Direct preference optimization',
  lora: 'LoRA adapter',
  qlora: 'Quantized LoRA',
  full_ft: 'Full fine-tune',
  ppo: 'PPO RLHF',
}

const FALLBACK_GPU_TYPES = ['A100-80G', 'A100-40G', 'V100-32G', 'T4-16G'] as const

const RECOMMENDED_GPUS: Record<string, string[]> = {
  sft: ['A100-80G', 'A100-40G'],
  dpo: ['A100-80G'],
  lora: ['A100-40G', 'V100-32G'],
  qlora: ['T4-16G', 'V100-32G'],
  full_ft: ['A100-80G'],
  ppo: ['A100-80G'],
}

const METHOD_ORDER: Array<TrainingJob['method']> = ['sft', 'dpo', 'lora', 'qlora', 'full_ft', 'ppo']

function clampGpuCount(v: unknown): number {
  const n = Math.floor(Number(v) || 1)
  return Math.max(1, Math.min(32, n))
}

function extractGpuTypes(raw: unknown): Array<{ name: string; vramGb?: number; price?: number }> {
  if (raw == null) return []
  if (Array.isArray(raw) && raw.every((x) => typeof x === 'string')) {
    return (raw as string[]).map((s) => ({ name: s }))
  }
  const candidates: unknown[] = []
  if (Array.isArray(raw) && raw.length && typeof raw[0] === 'object') candidates.push(...raw)
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const r = raw as Record<string, unknown>
    for (const k of ['gpuTypes', 'types', 'gpus']) {
      if (Array.isArray(r[k])) candidates.push(...(r[k] as unknown[]))
    }
    // Real backend GET /gpu/catalog → { catalog: { specs, offerings }, pricing }
    const catalog = r.catalog
    if (catalog && typeof catalog === 'object' && !Array.isArray(catalog)) {
      const specs = (catalog as Record<string, unknown>).specs
      if (Array.isArray(specs)) candidates.push(...(specs as unknown[]))
    }
    if (Array.isArray(r.specs)) candidates.push(...(r.specs as unknown[]))
    if (Array.isArray(r.data)) {
      const arr = r.data as unknown[]
      if (arr.length && typeof arr[0] === 'string') candidates.push(...arr)
      else if (arr.length && typeof arr[0] === 'object') candidates.push(...arr)
    }
  }
  const out: Array<{ name: string; vramGb?: number; price?: number }> = []
  for (const c of candidates) {
    if (typeof c === 'string') {
      out.push({ name: c })
      continue
    }
    if (c && typeof c === 'object') {
      const o = c as Record<string, unknown>
      const name = String(o.name ?? o.id ?? o.gpuType ?? o.type ?? '')
      if (!name) continue
      let vramGb: number | undefined
      if (typeof o.vramGb === 'number') vramGb = o.vramGb
      else if (typeof o.vramMb === 'number') vramGb = Math.round((o.vramMb as number) / 1024)
      else if (typeof o.vram_gb === 'number') vramGb = o.vram_gb as number
      let price: number | undefined
      if (typeof o.pricePerSecondCny === 'number') price = o.pricePerSecondCny as number
      else if (typeof o.price === 'number') price = o.price as number
      else if (typeof o.price_per_second === 'number') price = o.price_per_second as number
      out.push({ name, vramGb, price })
    }
  }
  const seen = new Set<string>()
  const deduped: typeof out = []
  for (const g of out) {
    if (seen.has(g.name)) continue
    seen.add(g.name)
    deduped.push(g)
  }
  return deduped
}

export function Training() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const filterState = searchParams.get('state') ?? ''
  const setFilterState = (v: string) => {
    const next = new URLSearchParams(searchParams)
    if (v) next.set('state', v)
    else next.delete('state')
    setSearchParams(next, { replace: true })
  }

  const tab = searchParams.get('tab') ?? 'jobs'
  const setTab = (v: string) => {
    const next = new URLSearchParams(searchParams)
    if (!v || v === 'jobs') next.delete('tab')
    else next.set('tab', v)
    setSearchParams(next, { replace: true })
  }

  const [baseModelId, setBaseModelId] = useState('')
  const [baseVersionId, setBaseVersionId] = useState('')
  const [datasetId, setDatasetId] = useState('')
  const [method, setMethod] = useState<TrainingJob['method']>('sft')
  const [gpuType, setGpuType] = useState('A100-80G')
  const [gpuCount, setGpuCount] = useState<number | ''>(1)
  const [err, setErr] = useState<string | null>(null)
  const [errCode, setErrCode] = useState<string | null>(null)
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null)
  const [advancedOpen, setAdvancedOpen] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' ? localStorage.getItem('training_advanced') === 'true' : false
    } catch {
      return false
    }
  })
  const [datasetSearch, setDatasetSearch] = useState('')
  const [groupFilter, setGroupFilter] = useState<'all' | 'active' | 'terminal'>('all')

  useEffect(() => {
    try {
      localStorage.setItem('training_advanced', String(advancedOpen))
    } catch {
      // ignore
    }
  }, [advancedOpen])

  // 数据集行「用于训练」深链：/training?datasetId=… 预选数据集
  useEffect(() => {
    const ds = searchParams.get('datasetId')
    if (ds) setDatasetId(ds)
  }, [searchParams])

  const list = useQuery({
    queryKey: ['training-jobs', activeOrgId, filterState],
    queryFn: () =>
      apiFetch<TrainingJob[]>('/training/jobs', {
        orgId: activeOrgId ?? undefined,
        params: filterState ? { state: filterState } : undefined,
      } as never),
    enabled: !!activeOrgId,
    refetchInterval: (q) => {
      const jobs = (q.state.data as unknown as TrainingJob[] | undefined) ?? []
      const hasActive = jobs.some((j) => !!ACTIVE_TRAINING_STATES[String((j as unknown as Record<string, unknown>).state ?? '')])
      return hasActive ? TRAINING_POLL_MS : false
    },
  })

  const datasets = useQuery({
    queryKey: ['datasets', activeOrgId],
    queryFn: () => apiFetch<Dataset[]>('/datasets', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const modelsQ = useQuery({
    queryKey: ['models', activeOrgId],
    queryFn: () => apiFetch<Model[]>('/models', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const versionsQ = useQuery({
    queryKey: ['model-versions', baseModelId, activeOrgId],
    queryFn: () =>
      apiFetch<ModelVersion[]>(`/models/${baseModelId}/versions`, {
        orgId: activeOrgId ?? undefined,
      }),
    enabled: !!activeOrgId && !!baseModelId,
  })

  const gpuCatalog = useQuery({
    queryKey: ['gpu-catalog', activeOrgId],
    queryFn: () => apiFetch<GpuType[]>('/gpu/catalog', { orgId: activeOrgId ?? undefined } as never),
    enabled: !!activeOrgId,
  })

  const submit = useMutation({
    mutationFn: () => {
      const coercedGpuCount = gpuCount === '' ? 1 : clampGpuCount(gpuCount)
      return apiFetch<TrainingJob>('/training/jobs', {
        method: 'POST',
        body: JSON.stringify({ orgId: activeOrgId, baseModelId, baseVersionId, datasetId, method, gpuType, gpuCount: coercedGpuCount }),
      })
    },
    onSuccess: () => {
      setErr(null)
      setErrCode(null)
      void qc.invalidateQueries({ queryKey: ['training-jobs', activeOrgId] })
      toast({ variant: 'success', title: t('training.toast.submittedTitle'), description: t('training.toast.submittedDesc', { method, gpuType, gpuCount: gpuCount === '' ? 1 : gpuCount }) })
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Submit failed'
      const code = e instanceof ApiError ? e.code : null
      setErr(msg)
      setErrCode(code)
      toast({ variant: 'error', title: t('training.toast.submitFailed'), description: msg })
    },
  })

  const cancel = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/training/jobs/${id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ orgId: activeOrgId }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['training-jobs', activeOrgId] })
      toast({ variant: 'success', title: t('training.toast.cancelledTitle'), description: t('training.toast.cancelledDesc') })
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Cancel failed'
      setErr(msg)
      toast({ variant: 'error', title: t('training.toast.cancelFailed'), description: msg })
    },
  })

  const resume = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/training/jobs/${id}/resume`, {
        method: 'POST',
        body: JSON.stringify({ orgId: activeOrgId }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['training-jobs', activeOrgId] })
      toast({ variant: 'success', title: t('training.toast.resumedTitle') })
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message} — ${t('training.toast.oomDesc')}` : e instanceof Error ? e.message : t('training.toast.resumeFailed')
      const code = e instanceof ApiError ? e.code : null
      setErr(msg)
      setErrCode(code)
      toast({ variant: 'error', title: t('training.toast.resumeFailed'), description: msg })
    },
  })

  const isQuotaError = useMemo(() => {
    if (errCode && (errCode === 'QUOTA_EXCEEDED' || errCode === 'NO_CAPACITY' || errCode.includes('QUOTA') || errCode.includes('NO_CAPACITY')))
      return true
    if (err && (err.includes('QUOTA_EXCEEDED') || err.includes('NO_CAPACITY') || err.includes('QUOTA') || err.includes('NO_CAPACITY'))) return true
    return false
  }, [err, errCode])

  if (!activeOrgId) {
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="training.title"
            actions={<span className="inline-flex items-center rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 py-0.5 font-mono text-xs tabular-nums text-enterprise-text">{t('training.jobsCount', { count: formatCount(0, locale) })}</span>}
          />
        </div>
        <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-8 text-center">
          <p className="font-mono text-sm font-medium text-enterprise-text">{t('training.noOrgTitle')}</p>
          <p className="mt-1 font-mono text-xs leading-5 text-enterprise-muted">{t('training.noOrgDesc')}</p>
          <a href="/" className="mt-4 inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('training.selectOrg')}</a>
        </div>
      </BlueprintShell>
    )
  }

  const jobs = (list.data as unknown as TrainingJob[] | undefined) ?? []
  const count = jobs.length
  const datasetOptions = (datasets.data as unknown as Dataset[] | undefined) ?? []
  const modelOptions = (modelsQ.data as unknown as Model[] | undefined) ?? []
  const versionOptions = ((versionsQ.data as unknown as ModelVersion[] | undefined) ?? []).filter(
    (v) => (v as unknown as Record<string, unknown>).lifecycleState === 'available',
  )

  const stateCounts = useMemo(() => {
    const m = new Map<string, number>()
    for (const j of jobs) {
      const s = String((j as unknown as Record<string, unknown>).state ?? '')
      m.set(s, (m.get(s) ?? 0) + 1)
    }
    return m
  }, [jobs])

  const activeCount = useMemo(() => {
    let n = 0
    for (const s of ACTIVE_STATES) n += stateCounts.get(s) ?? 0
    return n
  }, [stateCounts])
  const terminalCount = useMemo(() => {
    let n = 0
    for (const s of TERMINAL_STATES) n += stateCounts.get(s) ?? 0
    return n
  }, [stateCounts])

  const filteredJobs = useMemo(() => {
    if (groupFilter === 'active') return jobs.filter((j) => ACTIVE_STATES.includes(String((j as unknown as Record<string, unknown>).state ?? '') as never))
    if (groupFilter === 'terminal') return jobs.filter((j) => TERMINAL_STATES.includes(String((j as unknown as Record<string, unknown>).state ?? '') as never))
    return jobs
  }, [jobs, groupFilter])

  const catalogTypes = useMemo((): Array<{ name: string; vramGb?: number; price?: number }> => {
    const parsed = extractGpuTypes(gpuCatalog.data as unknown)
    if (parsed.length) return parsed
    return FALLBACK_GPU_TYPES.map((n) => ({ name: n }))
  }, [gpuCatalog.data])

  const filteredDatasets = useMemo(() => {
    const q = datasetSearch.trim().toLowerCase()
    if (!q) return datasetOptions
    return datasetOptions.filter((d) => {
      const r = d as unknown as Record<string, unknown>
      const name = String(r.name ?? '').toLowerCase()
      const id = String(r.id ?? '').toLowerCase()
      const fmt = String(r.format ?? '').toLowerCase()
      return name.includes(q) || id.includes(q) || fmt.includes(q)
    })
  }, [datasetOptions, datasetSearch])

  const recommendedForMethod = RECOMMENDED_GPUS[method] ?? []
  const isRecommendedGpu = recommendedForMethod.includes(gpuType)

  const gpuHint = useMemo(() => {
    if (isRecommendedGpu) {
      if (method === 'qlora' && gpuType === 'T4-16G') return t('training.recommend.t4Qlora')
      if (method === 'qlora') return t('training.recommend.qloraLow')
      if (method === 'sft' && gpuType.startsWith('A100')) return t('training.recommend.sftLarge')
      if (method === 'lora') return t('training.recommend.loraLight')
      return t('training.recommend.matched')
    }
    return t('training.recommend.notRecommended')
  }, [isRecommendedGpu, method, gpuType])

  const canSubmit = !!baseModelId && !!baseVersionId && !!datasetId && !submit.isPending

  const handleCardKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) {
      e.preventDefault()
      submit.mutate()
    }
  }

  const hasActive = jobs.some((j) => !!ACTIVE_TRAINING_STATES[String((j as unknown as Record<string, unknown>).state ?? '')])
  const isPolling = hasActive && !list.isError

  return (
    <BlueprintShell>
      <div className="space-y-0">
        {/* header — title + live indicator */}
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="training.title"
            actions={
              <>
                <span className="inline-flex items-center rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 py-0.5 font-mono text-xs tabular-nums text-enterprise-text">{t('training.jobsCount', { count: formatCount(count, locale) })}</span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 py-1 font-mono text-xs tabular-nums text-enterprise-muted">
                  <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 rounded-full motion-reduce:animate-none ${isPolling ? 'bg-enterprise-indigo landing-status-pulse' : 'bg-enterprise-border'}`} />
                  <span className="min-w-[3ch] text-center">{isPolling ? t('training.live') : t('training.idle')}</span>
                </span>
                <span className="sr-only" aria-live="polite" aria-atomic="true">
                  {isPolling ? t('training.polling', { ms: TRAINING_POLL_MS }) : t('training.pollingPaused')}
                </span>
              </>
            }
          />
        </div>

        {/* tabs: 训练任务 | 模型瘦身 */}
        <div className="flex items-center gap-2 border-b border-enterprise-border bg-enterprise-bg px-4" role="tablist" aria-label={t('training.tabsAria')}>
          <button
            type="button"
            role="tab"
            aria-selected={tab !== 'quantize'}
            onClick={() => setTab('jobs')}
            className={`relative inline-flex min-h-10 items-center border-b-2 px-3 font-mono text-xs font-medium tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${tab !== 'quantize' ? 'border-enterprise-indigo text-enterprise-text' : 'border-transparent text-enterprise-muted hover:text-enterprise-text'}`}
          >
            {t('training.tabs.jobs')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'quantize'}
            onClick={() => setTab('quantize')}
            className={`relative inline-flex min-h-10 items-center border-b-2 px-3 font-mono text-xs font-medium tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${tab === 'quantize' ? 'border-enterprise-indigo text-enterprise-text' : 'border-transparent text-enterprise-muted hover:text-enterprise-text'}`}
          >
            {t('training.tabs.quantize')}
          </button>
        </div>

        {tab === 'quantize' ? (
          <div className="p-4">
            <QuantizePanel />
          </div>
        ) : (
          <>
            {/* state filter — chip group (client-side) + count badges */}
            <div className="flex flex-wrap items-center gap-2 border-b border-enterprise-border bg-enterprise-bg px-4 py-3">
          <span className="font-mono text-xs text-enterprise-muted">{t('common.filter')}</span>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('training.filterGroupAria')}>
            <button
              type="button"
              onClick={() => setGroupFilter('all')}
              aria-pressed={groupFilter === 'all'}
              className={`inline-flex min-h-7 items-center rounded-full border px-3 py-0.5 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${groupFilter === 'all' ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:bg-[#6366F1]/90' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
            >
              {t('training.filter.all')} {count > 0 ? `(${formatCount(count, locale)})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setGroupFilter('active')}
              aria-pressed={groupFilter === 'active'}
              className={`inline-flex min-h-7 items-center rounded-full border px-3 py-0.5 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${groupFilter === 'active' ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:bg-[#6366F1]/90' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
            >
              {t('training.filter.active')}({formatCount(activeCount, locale)})
            </button>
            <button
              type="button"
              onClick={() => setGroupFilter('terminal')}
              aria-pressed={groupFilter === 'terminal'}
              className={`inline-flex min-h-7 items-center rounded-full border px-3 py-0.5 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${groupFilter === 'terminal' ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:bg-[#6366F1]/90' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
            >
              {t('training.filter.terminal')}({formatCount(terminalCount, locale)})
            </button>
          </div>
        </div>

        {/* submit — progressive disclosure: ≤4 visible groups */}
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border border-0">
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-4" onKeyDown={handleCardKeyDown}>
              <div>
                <h2 className="font-mono text-sm font-bold leading-none tracking-tight text-enterprise-text">{t('training.submit.title')}</h2>
                <p className="mt-1 text-xs leading-4 text-enterprise-muted">{t('training.submit.desc', { ms: TRAINING_POLL_MS })}</p>
              </div>

              {/* Row 1: base model + version chips — model select first, then version chips appear only after model chosen */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-raised font-mono text-xs font-semibold text-enterprise-muted">1</span>
                  <Label className="text-enterprise-text">{t('training.form.baseModel')}</Label>
                  {baseModelId ? <span className="font-mono text-xs text-enterprise-muted hidden md:inline">{t('training.selectedWithVersions', { id: shortId(baseModelId), count: formatCount(versionOptions.length, locale) })}</span> : null}
                </div>
                <div className="grid gap-3 md:grid-cols-[280px_1fr]">
                  <div className="space-y-1.5">
                    <Label htmlFor="training-model-select" className="sr-only">baseModelId</Label>
                    <Select
                      id="training-model-select"
                      value={baseModelId}
                      onChange={(e) => {
                        setBaseModelId(e.target.value)
                        setBaseVersionId('')
                      }}
                      aria-label={t('training.aria.selectBaseModel')}
                      className="h-9 rounded-none border-enterprise-border bg-enterprise-surface font-mono text-xs text-enterprise-text focus-visible:ring-enterprise-indigo"
                    >
                      <option value="">{modelsQ.isLoading ? t('training.loading') : t('training.selectModelPlaceholder')}</option>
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
                    <span className="block font-mono text-xs leading-none text-enterprise-muted">{modelsQ.isLoading ? t('training.loading') : t('training.modelsAndVersions', { count: modelOptions.length })}</span>
                  </div>
                  <div className="space-y-1.5">
                    <span className="block font-mono text-xs font-medium tracking-tight text-enterprise-muted">{t('training.form.baseVersion')}</span>
                    {!baseModelId ? (
                      <div className="flex min-h-9 items-center rounded-none border border-dashed border-enterprise-border bg-enterprise-bg px-3 py-2 font-mono text-xs text-enterprise-subtle">{t('training.selectModelFirst')}</div>
                    ) : versionsQ.isLoading ? (
                      <div className="flex min-h-9 items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface px-3 py-2">
                        <span className="h-3 w-3 animate-spin rounded-full border-2 border-enterprise-muted border-t-transparent motion-reduce:animate-none" aria-hidden="true" />
                        <span className="font-mono text-xs text-enterprise-muted">{t('training.loadingVersions')}</span>
                      </div>
                    ) : versionOptions.length === 0 ? (
                      <div className="flex min-h-9 items-center rounded-none border border-dashed border-enterprise-border bg-enterprise-bg px-3 py-2 font-mono text-xs text-enterprise-muted">{t('training.form.noAvailableVersion')}</div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('training.aria.selectBaseVersion')}>
                        {versionOptions.map((v) => {
                          const id = String((v as unknown as Record<string, unknown>).id ?? '')
                          const isSelected = baseVersionId === id
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setBaseVersionId(id)}
                              aria-pressed={isSelected}
                              className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${isSelected ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:bg-[#6366F1]/90' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
                              title={id}
                            >
                              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${isSelected ? 'bg-white' : 'bg-enterprise-indigo'}`} aria-hidden="true" />
                              {shortId(id)}
                              <span className={`ml-1 rounded-full px-1.5 py-0 text-xs leading-none ${isSelected ? 'bg-white/20 text-white' : 'bg-enterprise-raised text-enterprise-muted border border-enterprise-border'}`}>{t('training.available')}</span>
                            </button>
                          )
                        })}
                      </div>
                    )}
                    {baseModelId && versionOptions.length > 0 ? (
                      <span className="block font-mono text-xs leading-none text-enterprise-muted">{baseVersionId ? t('training.selectedVersion', { id: shortId(baseVersionId) }) : t('training.selectAvailableVersion')}</span>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Row 2: dataset picker — searchable combobox as cards/chips */}
              <div className="space-y-2 border-t border-enterprise-border pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-raised font-mono text-xs font-semibold text-enterprise-muted">2</span>
                  <Label className="text-enterprise-text">{t('training.form.dataset')}</Label>
                  {datasetId ? <span className="font-mono text-xs text-enterprise-muted hidden md:inline">{t('training.selectedDataset', { id: shortId(datasetId) })}</span> : null}
                  <span className="ml-auto font-mono text-xs text-enterprise-subtle">{datasets.isLoading ? t('training.loading') : t('training.datasetsCount', { count: formatCount(datasetOptions.length, locale) })}</span>
                </div>
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input
                        value={datasetSearch}
                        onChange={(e) => setDatasetSearch(e.target.value)}
                        placeholder={t('training.searchDatasetPlaceholder')}
                        aria-label={t('training.aria.searchDatasets')}
                        className="h-8 rounded-none border-enterprise-border bg-enterprise-bg pl-8 font-mono text-xs focus-visible:ring-enterprise-indigo"
                      />
                      <span aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-enterprise-subtle">⌕</span>
                    </div>
                    {datasetSearch ? (
                      <button
                        type="button"
                        onClick={() => setDatasetSearch('')}
                        className="inline-flex h-8 shrink-0 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 font-mono text-xs text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                      >
                        {t('training.clear')}
                      </button>
                    ) : null}
                  </div>
                  {datasets.isLoading ? (
                    <div className="grid gap-2 md:grid-cols-2">
                      {[0, 1, 2, 3].map((i) => (
                        <div key={i} className="h-[56px] animate-pulse rounded-none border border-enterprise-border bg-enterprise-surface motion-reduce:animate-none" />
                      ))}
                    </div>
                  ) : datasets.isError ? (
                    <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-3 font-mono text-xs text-enterprise-muted">
                      {t('training.loadFailed')} {datasets.error instanceof Error ? datasets.error.message : t('common.failed')}
                      <button type="button" onClick={() => datasets.refetch()} className="ml-2 inline-flex min-h-6 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 text-xs font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('training.retry')}</button>
                    </div>
                  ) : filteredDatasets.length === 0 ? (
                    <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-4 text-center">
                      <p className="font-mono text-xs text-enterprise-muted">{datasetOptions.length === 0 ? t('training.noDatasetCreate') : t('training.noMatchSearch', { q: datasetSearch })}</p>
                    </div>
                  ) : (
                    <div className="grid max-h-[220px] gap-2 overflow-auto pr-1 md:grid-cols-2" role="group" aria-label={t('training.aria.selectDataset')}>
                      {filteredDatasets.map((d) => {
                        const r = d as unknown as Record<string, unknown>
                        const id = String(r.id ?? '')
                        const name = String(r.name ?? id)
                        const fmt = String(r.format ?? '—')
                        const rowCount = r.rowCount != null ? String(r.rowCount) : '—'
                        const selected = datasetId === id
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setDatasetId(id)}
                            aria-pressed={selected}
                            className={`group flex w-full items-center justify-between gap-3 rounded-none border p-3 text-left motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${selected ? 'border-enterprise-indigo bg-[#6366F1]/10' : 'border-enterprise-border bg-enterprise-bg hover:bg-enterprise-raised hover:border-enterprise-border-strong'}`}
                          >
                            <span className="min-w-0 flex-1">
                              <span className={`block truncate font-mono text-xs font-medium ${selected ? 'text-enterprise-text' : 'text-enterprise-text group-hover:text-enterprise-text'}`}>{name}</span>
                              <span className="mt-0.5 block truncate font-mono text-xs text-enterprise-muted">{shortId(id)} · {fmt} · {t('training.rows', { count: formatCount(Number(rowCount), locale) } as never)}</span>
                            </span>
                            <span className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs ${selected ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-subtle group-hover:border-enterprise-dim'}`} aria-hidden="true">
                              {selected ? '✓' : '·'}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                  {datasetId ? (
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs text-enterprise-muted">
                      <span>{t('training.selected')}</span>
                      <CopyableId id={datasetId} />
                      <button type="button" onClick={() => setDatasetId('')} className="ml-1 inline-flex h-6 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 text-xs text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('training.clearSelection')}</button>
                    </div>
                  ) : (
                    <span className="block font-mono text-xs leading-none text-enterprise-muted">{t('training.form.datasetHint')}</span>
                  )}
                </div>
              </div>

              {/* Row 3: method chips + gpuType + gpuCount — always visible */}
              <div className="space-y-3 border-t border-enterprise-border pt-4">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-raised font-mono text-xs font-semibold text-enterprise-muted">3</span>
                  <Label className="text-enterprise-text">{t('training.form.methodAndGpu')}</Label>
                  <span className="ml-auto hidden font-mono text-xs text-enterprise-subtle md:inline">{t('training.recommendBadge')}</span>
                </div>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <span className="block font-mono text-xs font-medium tracking-tight text-enterprise-muted">{t('training.methodLabel')}</span>
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('training.aria.trainingMethod')}>
                      {METHOD_ORDER.map((m) => {
                        const isSelected = method === m
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setMethod(m)}
                            aria-pressed={isSelected}
                            className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${isSelected ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:bg-[#6366F1]/90' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim'}`}
                            title={t(`training.methods.${m}`, { defaultValue: m })}
                          >
                            {m}
                            <span className={`hidden text-xs leading-none md:inline ${isSelected ? 'text-white/70' : 'text-enterprise-subtle'}`}>{t(`training.methods.${m}`, { defaultValue: '' })}</span>
                          </button>
                        )
                      })}
                    </div>
                    <span className="block font-mono text-xs leading-none text-enterprise-subtle">{t('training.form.selectMethod')}</span>
                  </div>

                  <div className="grid gap-3 md:grid-cols-[1fr_140px]">
                    <div className="space-y-1.5">
                      <Label htmlFor="gpuType">{t('training.gpuTypeLabel')}</Label>
                      <Select
                        id="gpuType"
                        value={gpuType}
                        onChange={(e) => setGpuType(e.target.value)}
                        aria-label={t('training.aria.gpuType')}
                        className="h-9 rounded-none border-enterprise-border bg-enterprise-surface font-mono text-xs text-enterprise-text focus-visible:ring-enterprise-indigo"
                      >
                        {catalogTypes.map((g) => {
                          const isRec = recommendedForMethod.includes(g.name)
                          const labelBase = g.vramGb != null && g.price != null ? `${g.name} · ${g.vramGb}GB · ${formatPrice(g.price, { per: 's', locale })}` : g.name
                          return (
                            <option key={g.name} value={g.name}>
                              {isRec ? t('training.recommended', { base: labelBase }) : labelBase}
                            </option>
                          )
                        })}
                      </Select>
                      <span className="flex items-center gap-1.5 font-mono text-xs leading-4 text-enterprise-muted" aria-live="polite">
                        <span aria-hidden="true" className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${isRecommendedGpu ? 'bg-enterprise-indigo' : 'bg-enterprise-muted'}`} />
                        {gpuHint}
                        {isRecommendedGpu ? <span className="inline-flex items-center rounded-full border border-[#6366F1]/20 bg-[#6366F1]/10 px-1.5 py-0 font-mono text-xs leading-none text-enterprise-indigo">{t('training.recommendTag')}</span> : null}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="gpuCount">{t('training.gpuCountLabel')}</Label>
                      <Select
                        id="gpuCount"
                        value={String(gpuCount === '' ? 1 : gpuCount)}
                        onChange={(e) => setGpuCount(Number(e.target.value) as never)}
                        aria-label={t('training.aria.gpuCount')}
                        className="h-9 rounded-none border-enterprise-border bg-enterprise-surface font-mono text-xs text-enterprise-text focus-visible:ring-enterprise-indigo"
                      >
                        {[1, 2, 4, 8].map((n) => (
                          <option key={n} value={String(n)}>
                            {n}
                          </option>
                        ))}
                      </Select>
                      <span className="block font-mono text-xs leading-none text-enterprise-muted">1 · 2 · 4 · 8</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Advanced disclosure — hides custom gpuType free-text, FALLBACK details, manual ULID inputs, state filter fallback */}
              <div className="border-t border-enterprise-border pt-3">
                <button
                  type="button"
                  onClick={() => setAdvancedOpen((v) => !v)}
                  aria-expanded={advancedOpen}
                  aria-controls="training-advanced"
                  className="inline-flex min-h-8 w-full items-center justify-between rounded-none border border-enterprise-border bg-enterprise-bg px-3 py-2 font-mono text-xs text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg motion-reduce:transition-none"
                >
                  <span className="inline-flex items-center gap-2">
                    <span aria-hidden="true" className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full border ${advancedOpen ? 'bg-enterprise-indigo border-enterprise-indigo' : 'bg-transparent border-enterprise-muted'}`} />
                    {t('training.advanced')} {advancedOpen ? t('training.advancedCollapse') : t('training.advancedExpand')}
                  </span>
                  <span aria-hidden="true" className="ml-2 text-enterprise-subtle">{advancedOpen ? '−' : '+'}</span>
                </button>

                {advancedOpen ? (
                  <div id="training-advanced" className="mt-3 space-y-4 rounded-none border border-enterprise-border bg-enterprise-bg p-3">
                    {/* manual ULID inputs fallback */}
                    <div className="space-y-2">
                      <p className="font-mono text-xs font-medium text-enterprise-text">{t('training.form.manualFallback')}</p>
                      <div className="grid gap-3 md:grid-cols-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="baseModelId-manual">{t('training.form.baseModelIdManual')}</Label>
                          <Input
                            id="baseModelId-manual"
                            value={baseModelId}
                            onChange={(e) => {
                              setBaseModelId(e.target.value)
                              setBaseVersionId('')
                            }}
                            placeholder={t('training.placeholders.modelUlid')}
                            className="font-mono text-xs focus-visible:ring-enterprise-indigo"
                          />
                          <span className="block font-mono text-xs leading-none text-enterprise-muted">{t('training.form.pasteUlid')}</span>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="baseVersionId-manual">{t('training.form.baseVersionIdManual')}</Label>
                          <Input
                            id="baseVersionId-manual"
                            value={baseVersionId}
                            onChange={(e) => setBaseVersionId(e.target.value)}
                            placeholder={t('training.placeholders.versionUlid')}
                            className="font-mono text-xs focus-visible:ring-enterprise-indigo"
                            disabled={!baseModelId}
                          />
                          <span className="block font-mono text-xs leading-none text-enterprise-muted">{t('training.availableVersionPaste')}</span>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="datasetId-manual">{t('training.form.datasetIdManual')}</Label>
                          <Input
                            id="datasetId-manual"
                            value={datasetId}
                            onChange={(e) => setDatasetId(e.target.value)}
                            placeholder={t('training.placeholders.datasetUlid')}
                            className="font-mono text-xs focus-visible:ring-enterprise-indigo"
                          />
                          <span className="block font-mono text-xs leading-none text-enterprise-muted">{t('training.pasteOrSelect')}</span>
                        </div>
                      </div>
                    </div>

                    {/* custom gpuType free-text + FALLBACK details + gpuCount full range */}
                    <div className="grid gap-3 border-t border-enterprise-border pt-3 md:grid-cols-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="gpuType-custom">{t('training.customGpuType')}</Label>
                        <Input
                          id="gpuType-custom"
                          value={gpuType}
                          onChange={(e) => setGpuType(e.target.value)}
                          placeholder={t('training.placeholders.gpuExample')}
                          className="font-mono text-xs focus-visible:ring-enterprise-indigo"
                        />
                        <span className="block font-mono text-xs leading-none text-enterprise-muted">{t('training.freeTextOverride')}</span>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="gpuCount-custom">{t('training.gpuCountRange')}</Label>
                        <Input
                          id="gpuCount-custom"
                          type="number"
                          min={1}
                          max={32}
                          value={gpuCount}
                          onChange={(e) => {
                            const v = e.target.value
                            if (v === '') setGpuCount('')
                            else setGpuCount(clampGpuCount(v))
                          }}
                          onBlur={() => {
                            if (gpuCount === '') setGpuCount(1)
                            else setGpuCount(clampGpuCount(gpuCount))
                          }}
                          className="focus-visible:ring-enterprise-indigo"
                        />
                        <span className="block font-mono text-xs leading-none text-enterprise-muted">{t('training.fullRange')}</span>
                      </div>
                      <div className="space-y-1.5">
                        <span className="block font-mono text-xs font-medium tracking-tight text-enterprise-muted">{t('training.form.availableGpuFallback')}</span>
                        <details className="group rounded-none border border-enterprise-border bg-enterprise-surface px-3 py-2">
                          <summary className="cursor-pointer list-none font-mono text-xs text-enterprise-muted underline decoration-dotted underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('training.form.expandFallback')}</summary>
                          <div className="mt-2 flex flex-wrap gap-1.5" aria-label={t('training.aria.fallbackGpuTypes')}>
                            {FALLBACK_GPU_TYPES.map((n) => (
                              <span key={n} className="inline-flex items-center rounded-full border border-enterprise-border bg-enterprise-bg px-2 py-0.5 font-mono text-xs text-enterprise-muted">
                                {n}
                              </span>
                            ))}
                          </div>
                          <p className="mt-2 font-mono text-xs leading-4 text-enterprise-subtle">{t('training.form.catalogFallbackHint')}</p>
                        </details>
                      </div>
                    </div>

                    {/* state filter fallback — original Select */}
                    <div className="space-y-1.5 border-t border-enterprise-border pt-3">
                      <Label htmlFor="training-state-select-advanced">{t('training.form.serverStateFilter')}</Label>
                      <Select
                        id="training-state-select-advanced"
                        value={filterState}
                        onChange={(e) => setFilterState(e.target.value)}
                        className="h-9 w-full max-w-[320px] rounded-none border-enterprise-border bg-enterprise-surface font-mono text-xs text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text focus-visible:ring-enterprise-indigo"
                        aria-label={t('training.aria.filterByState')}
                      >
                        <option value="">{t('training.form.allStatesServer')}</option>
                        <optgroup label={t('training.optgroup.active', { count: formatCount(ACTIVE_STATES.length, locale) })}>
                          {ACTIVE_STATES.map((s) => {
                            const c = stateCounts.get(s) ?? 0
                            const stateLabel = t(`training.states.${s}`, { defaultValue: s })
                            return (
                              <option key={s} value={s}>
                                {c > 0 ? t('training.stateWithCount', { state: stateLabel, count: formatCount(c, locale) }) : stateLabel}
                              </option>
                            )
                          })}
                        </optgroup>
                        <optgroup label={t('training.optgroup.terminal', { count: formatCount(TERMINAL_STATES.length, locale) })}>
                          {TERMINAL_STATES.map((s) => {
                            const c = stateCounts.get(s) ?? 0
                            const stateLabel = t(`training.states.${s}`, { defaultValue: s })
                            return (
                              <option key={s} value={s}>
                                {c > 0 ? t('training.stateWithCount', { state: stateLabel, count: formatCount(c, locale) }) : stateLabel}
                              </option>
                            )
                          })}
                        </optgroup>
                      </Select>
                      <span className="block font-mono text-xs leading-4 text-enterprise-muted">{t('training.form.serverStateHint')}</span>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* 提交 — 表单末尾通栏，算力行保持纯选择 */}
              <div className="space-y-1.5 border-t border-enterprise-border pt-4">
                <Button
                  onClick={() => submit.mutate()}
                  loading={submit.isPending}
                  disabled={!canSubmit}
                  className="w-full rounded-full focus-visible:ring-enterprise-indigo focus-visible:ring-offset-enterprise-bg"
                >
                  {t('training.submit.button')} <span aria-hidden="true" className="ml-1">→</span>
                </Button>
                <p className="text-center font-mono text-xs leading-4 text-enterprise-subtle">{t('training.form.quickSubmit')}</p>
              </div>

              {err && (
                <div className={`rounded-none p-3 text-sm ${isQuotaError ? 'border border-dashed border-enterprise-border bg-enterprise-bg text-enterprise-text' : 'border border-[#ef4444]/20 bg-[#ef4444]/10 text-enterprise-danger'}`}>
                  <span className="font-mono text-xs break-all">{err}</span>
                  {isQuotaError && (
                    <div className="mt-1.5 rounded-none border border-dashed border-enterprise-border bg-enterprise-bg px-2.5 py-2 font-mono text-xs leading-5 text-enterprise-muted">
                      {t('training.quotaHint')}
                    </div>
                  )}
                </div>
              )}
              {!err && (
                <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg px-3 py-2 text-xs leading-relaxed text-enterprise-muted">{t('training.jobStatusDesc', { ms: TRAINING_POLL_MS })}</div>
              )}
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>

        {/* list states */}
        {list.isLoading ? (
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
        ) : list.isError ? (
          <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
            <p className="font-mono text-sm font-medium text-enterprise-text">{t('training.list.failedTitle')}</p>
            <p className="mt-1 font-mono text-xs leading-5 text-enterprise-muted">{t('training.list.failedDesc')}</p>
            <p className="mt-1 font-mono text-xs break-all text-enterprise-muted">{list.error instanceof Error ? list.error.message : t('common.failed')}</p>
            <button type="button" onClick={() => list.refetch()} className="mt-3 inline-flex min-h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('training.retry')}</button>
          </div>
        ) : jobs.length === 0 ? (
          filterState || groupFilter !== 'all' ? (
            <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
              <p className="font-mono text-sm font-medium text-enterprise-text">{t('training.empty.noMatchingJobs')}</p>
              <p className="mt-1 text-xs leading-5 text-enterprise-muted">{filterState ? t('training.list.noMatchingDesc', { state: filterState }) : groupFilter !== 'all' ? t('training.list.groupNoMatching', { group: groupFilter }) : t('training.noMatchingJobs')}</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => setFilterState('')} className="inline-flex min-h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('training.clearServerFilter')}</button>
                <button type="button" onClick={() => setGroupFilter('all')} className="inline-flex min-h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('training.clearClientFilter')}</button>
              </div>
            </div>
          ) : (
            <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-8 text-center">
              <p className="font-mono text-sm font-medium text-enterprise-text">{t('training.empty.noJobsYet')}</p>
              <p className="mt-1 max-w-[60ch] mx-auto text-xs leading-5 text-enterprise-muted">{t('training.list.noJobsDesc')}</p>
              <button type="button" onClick={() => document.getElementById('training-model-select')?.focus()} className="mt-4 inline-flex min-h-9 items-center rounded-full bg-enterprise-inverse px-5 text-xs font-medium tabular-nums text-enterprise-on-inverse hover:bg-[#FAFAFA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('training.empty.submitFirst')}</button>
            </div>
          )
        ) : filteredJobs.length === 0 ? (
          <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
            <p className="font-mono text-sm font-medium text-enterprise-text">{t('training.empty.noMatchingJobs')}</p>
            <p className="mt-1 text-xs leading-5 text-enterprise-muted">{t('training.clientFilterNoResult', { filter: groupFilter, count: formatCount(count, locale) })}</p>
            <button type="button" onClick={() => setGroupFilter('all')} className="mt-3 inline-flex min-h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('training.empty.clearFilter')}</button>
          </div>
        ) : (
          <BlueprintGrid cols={1} className="gap-px bg-enterprise-border motion-list">
            {filteredJobs.map((j, idx) => {
              const jr = j as unknown as Record<string, unknown>
              const jId = String(jr.id ?? `job-${idx}`)
              const jState = String(jr.state ?? 'unknown')
              const jMethod = String(jr.method ?? '—')
              const title = METHOD_TITLES[jMethod] ?? jMethod
              const canCancel = ['queued', 'provisioning', 'initializing', 'running', 'checkpointing'].includes(jState)
              const canResume = jState === 'failed'
              const num = String(idx + 1).padStart(2, '0')
              return (
                <NumberedRow key={jId} num={num} title={title} description={`${jMethod} · ${String(jr.gpuType ?? '—')}×${String(jr.gpuCount ?? '—')}`} href={`/training/${jId}`}>
                  <span className="flex flex-wrap items-center gap-1.5">
                    {(() => {
                      // 训练域状态词（failed → 训练失败，与部署域「未就绪」区分）；错误原因已在行尾展示
                      const h = humanStateLabel(jState, { t, domain: 'training' })
                      return (
                        <Badge variant={stateBadge(jState) as never} className="font-mono text-xs tabular-nums" title={jState}>{h.label}</Badge>
                      )
                    })()}
                    <span className="font-mono text-xs tabular-nums text-enterprise-muted">{String(jr.gpuType ?? '—')}×{String(jr.gpuCount ?? '—')}</span>
                    <span aria-hidden="true" className="text-enterprise-muted">·</span>
                    <span className="font-mono text-xs text-enterprise-muted">{jMethod}</span>
                    <span className="ml-1 inline-flex items-center gap-1">
                      <Link to={`/training/${jId}`} onClick={(e) => e.stopPropagation()} className="inline-flex h-7 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('training.list.detail')}</Link>
                      {canCancel && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            setConfirmCancelId(jId)
                          }}
                          className="inline-flex h-7 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                        >{t('training.list.cancel')}</button>
                      )}
                      {canResume && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            resume.mutate(jId)
                          }}
                          title={t('training.list.resumeTitle')}
                          className="inline-flex h-7 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                        >{t('training.list.resume')}</button>
                      )}
                    </span>
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1 font-mono text-xs">
                    <span>{t('training.list.base')}</span> <CopyableId id={jr.baseModelId} /> <span>/</span> <CopyableId id={jr.baseVersionId} /> <span aria-hidden="true">·</span> <span>{t('training.list.dataset')}</span> <CopyableId id={jr.datasetId} />
                    {jr.outputVersionId ? (
                      <>
                        <span aria-hidden="true">→</span> <span>{t('training.list.output')}</span> <CopyableId id={jr.outputVersionId} />
                      </>
                    ) : null}
                    {jr.error ? <span className="break-all text-enterprise-danger">{String(jr.error)}</span> : null}
                  </span>
                </NumberedRow>
              )
            })}
          </BlueprintGrid>
        )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={!!confirmCancelId}
        onOpenChange={(open) => {
          if (!open) setConfirmCancelId(null)
        }}
        title={t('training.confirm.cancelTitle')}
        description={t('training.confirm.cancelDesc', { id: confirmCancelId ?? '' })}
        confirmText={t('training.confirm.confirmText')}
        cancelText={t('training.confirm.cancelText')}
        variant="destructive"
        loading={cancel.isPending}
        onConfirm={() => {
          if (confirmCancelId) cancel.mutate(confirmCancelId)
          setConfirmCancelId(null)
        }}
        onCancel={() => setConfirmCancelId(null)}
      />
    </BlueprintShell>
  )
}
