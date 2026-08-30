import { useState, useMemo, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { shortId } from '@/lib/unwrap'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { BlueprintShell, BlueprintGrid, BlueprintGridCell, NumberedRow } from '@/components/blueprint'
import type { TrainingJob, Dataset, Model, ModelVersion, GpuType } from '@/types/api'
import { TRAINING_POLL_MS } from '@/lib/constants'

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
    for (const k of ['gpuTypes', 'types', 'gpus', 'catalog']) {
      if (Array.isArray(r[k])) candidates.push(...(r[k] as unknown[]))
    }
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
      toast({ variant: 'success', title: 'Training job submitted', description: `${method} · ${gpuType}×${gpuCount === '' ? 1 : gpuCount}` })
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Submit failed'
      const code = e instanceof ApiError ? e.code : null
      setErr(msg)
      setErrCode(code)
      toast({ variant: 'error', title: 'Submit failed', description: msg })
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
      toast({ variant: 'success', title: 'Job cancelled', description: 'Cancellation requested — job will transition to cancelled.' })
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Cancel failed'
      setErr(msg)
      toast({ variant: 'error', title: 'Cancel failed', description: msg })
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
      toast({ variant: 'success', title: 'Job resumed' })
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message} — OOM is non-recoverable, resumeCount may be exceeded` : e instanceof Error ? e.message : 'Resume failed'
      const code = e instanceof ApiError ? e.code : null
      setErr(msg)
      setErrCode(code)
      toast({ variant: 'error', title: 'Resume failed', description: msg })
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
        <div className="flex items-center justify-between gap-4 border-b border-[#222225] bg-[#111113] px-4 py-4">
          <h1 className="font-mono text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-none tracking-[-0.02em] text-[#FAFAFA] text-balance">训练 Training</h1>
          <span className="inline-flex items-center rounded-full border border-[#222225] bg-[#111113] px-2.5 py-0.5 font-mono text-xs tabular-nums text-[#FAFAFA]">0 jobs</span>
        </div>
        <div className="border border-dashed border-[#222225] bg-[#000] p-8 text-center">
          <p className="font-mono text-sm font-medium text-[#FAFAFA]">No organization selected</p>
          <p className="mt-1 font-mono text-xs leading-5 text-[#A1A1AA]">Select an org to list and submit training jobs — every request is scoped by ?orgId.</p>
          <a href="/" className="mt-4 inline-flex min-h-9 items-center rounded-full border border-[#222225] bg-[#111113] px-4 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">Select org</a>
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
      if (method === 'qlora' && gpuType === 'T4-16G') return 'T4 推荐用于 QLoRA 节省显存'
      if (method === 'qlora') return '推荐用于 QLoRA · 低显存微调'
      if (method === 'sft' && gpuType.startsWith('A100')) return '推荐用于 SFT · 大显存全参'
      if (method === 'lora') return '推荐用于 LoRA · 轻量适配器'
      return '推荐组合 · 已匹配方法'
    }
    return '该 GPU 非推荐'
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
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222225] bg-[#111113] px-4 py-4">
          <h1 className="font-mono text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-none tracking-[-0.02em] text-[#FAFAFA] text-balance">训练 Training</h1>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-[#222225] bg-[#111113] px-2.5 py-0.5 font-mono text-xs tabular-nums text-[#FAFAFA]">{count} jobs</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#222225] bg-[#111113] px-2.5 py-1 font-mono text-xs tabular-nums text-[#A1A1AA]">
              <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 rounded-full motion-reduce:animate-none ${isPolling ? 'bg-[#6366F1] motion-safe:animate-pulse' : 'bg-[#222225]'}`} />
              <span className="min-w-[3ch] text-center">{isPolling ? 'Live' : 'Idle'}</span>
            </span>
            <span className="sr-only" aria-live="polite" aria-atomic="true">
              {isPolling ? `Polling every ${TRAINING_POLL_MS}ms` : 'Polling paused — no active jobs'}
            </span>
          </div>
        </div>

        {/* state filter — chip group (client-side) + count badges */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#222225] bg-[#000] px-4 py-3">
          <span className="font-mono text-xs text-[#A1A1AA]">筛选</span>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by state group">
            <button
              type="button"
              onClick={() => setGroupFilter('all')}
              aria-pressed={groupFilter === 'all'}
              className={`inline-flex min-h-7 items-center rounded-full border px-3 py-0.5 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] ${groupFilter === 'all' ? 'border-[#6366F1] bg-[#6366F1] text-white hover:bg-[#6366F1]/90' : 'border-[#222225] bg-[#111113] text-[#A1A1AA] hover:bg-[#0a0a0a] hover:text-[#FAFAFA] hover:border-[#3f3f46]'}`}
            >
              全部 {count > 0 ? `(${count})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setGroupFilter('active')}
              aria-pressed={groupFilter === 'active'}
              className={`inline-flex min-h-7 items-center rounded-full border px-3 py-0.5 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] ${groupFilter === 'active' ? 'border-[#6366F1] bg-[#6366F1] text-white hover:bg-[#6366F1]/90' : 'border-[#222225] bg-[#111113] text-[#A1A1AA] hover:bg-[#0a0a0a] hover:text-[#FAFAFA] hover:border-[#3f3f46]'}`}
            >
              活动中({activeCount})
            </button>
            <button
              type="button"
              onClick={() => setGroupFilter('terminal')}
              aria-pressed={groupFilter === 'terminal'}
              className={`inline-flex min-h-7 items-center rounded-full border px-3 py-0.5 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] ${groupFilter === 'terminal' ? 'border-[#6366F1] bg-[#6366F1] text-white hover:bg-[#6366F1]/90' : 'border-[#222225] bg-[#111113] text-[#A1A1AA] hover:bg-[#0a0a0a] hover:text-[#FAFAFA] hover:border-[#3f3f46]'}`}
            >
              已结束({terminalCount})
            </button>
          </div>
          <span className="ml-auto hidden items-center gap-1.5 font-mono text-xs text-[#71717a] md:inline-flex" aria-hidden="true">
            <span className="h-1 w-1 rounded-full bg-[#222225]" /> 客户端筛选 · 服务端筛选在高级中
          </span>
        </div>

        {/* submit — progressive disclosure: ≤4 visible groups */}
        <BlueprintGrid cols={1} className="gap-px bg-[#222225] border-0">
          <BlueprintGridCell className="bg-[#111113] p-4">
            <div className="space-y-4" onKeyDown={handleCardKeyDown}>
              <div>
                <h2 className="font-mono text-sm font-bold leading-none tracking-tight text-[#FAFAFA]">Submit job</h2>
                <p className="mt-1 text-xs leading-4 text-[#A1A1AA]">Submit a new training job · queued → provisioning → initializing → running → checkpointing → finalizing → completed. Polls every {TRAINING_POLL_MS}ms while active.</p>
              </div>

              {/* Row 1: base model + version chips — model select first, then version chips appear only after model chosen */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#222225] bg-[#0a0a0a] font-mono text-xs font-semibold text-[#A1A1AA]">1</span>
                  <Label className="text-[#FAFAFA]">基础模型 · Base model</Label>
                  {baseModelId ? <span className="font-mono text-xs text-[#A1A1AA] hidden md:inline">· 已选 {shortId(baseModelId)} · {versionOptions.length} available</span> : null}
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
                      aria-label="Select base model"
                      className="h-9 rounded-none border-[#222225] bg-[#111113] font-mono text-xs text-[#FAFAFA] focus-visible:ring-[#6366F1]"
                    >
                      <option value="">{modelsQ.isLoading ? 'Loading…' : '— 选择模型 —'}</option>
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
                    <span className="block font-mono text-xs leading-none text-[#A1A1AA]">{modelsQ.isLoading ? '加载中…' : `${modelOptions.length} models · 选择后显示版本`}</span>
                  </div>
                  <div className="space-y-1.5">
                    <span className="block font-mono text-xs font-medium tracking-tight text-[#A1A1AA]">baseVersionId · 可用版本</span>
                    {!baseModelId ? (
                      <div className="flex min-h-9 items-center rounded-none border border-dashed border-[#222225] bg-[#000] px-3 py-2 font-mono text-xs text-[#71717a]">先选择模型以查看可用版本</div>
                    ) : versionsQ.isLoading ? (
                      <div className="flex min-h-9 items-center gap-2 rounded-none border border-[#222225] bg-[#111113] px-3 py-2">
                        <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#A1A1AA] border-t-transparent motion-reduce:animate-none" aria-hidden="true" />
                        <span className="font-mono text-xs text-[#A1A1AA]">加载版本…</span>
                      </div>
                    ) : versionOptions.length === 0 ? (
                      <div className="flex min-h-9 items-center rounded-none border border-dashed border-[#222225] bg-[#000] px-3 py-2 font-mono text-xs text-[#A1A1AA]">无可用版本 · 请先发布 available 版本</div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Select base version">
                        {versionOptions.map((v) => {
                          const id = String((v as unknown as Record<string, unknown>).id ?? '')
                          const isSelected = baseVersionId === id
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setBaseVersionId(id)}
                              aria-pressed={isSelected}
                              className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] ${isSelected ? 'border-[#6366F1] bg-[#6366F1] text-white hover:bg-[#6366F1]/90' : 'border-[#222225] bg-[#111113] text-[#A1A1AA] hover:bg-[#0a0a0a] hover:text-[#FAFAFA] hover:border-[#3f3f46]'}`}
                              title={id}
                            >
                              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${isSelected ? 'bg-white' : 'bg-[#6366F1]'}`} aria-hidden="true" />
                              {shortId(id)}
                              <span className={`ml-1 rounded-full px-1.5 py-0 text-xs leading-none ${isSelected ? 'bg-white/20 text-white' : 'bg-[#0a0a0a] text-[#A1A1AA] border border-[#222225]'}`}>available</span>
                            </button>
                          )
                        })}
                      </div>
                    )}
                    {baseModelId && versionOptions.length > 0 ? (
                      <span className="block font-mono text-xs leading-none text-[#A1A1AA]">{baseVersionId ? `已选 ${shortId(baseVersionId)}` : '选择一个 available 版本 · 仅展示 available'}</span>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Row 2: dataset picker — searchable combobox as cards/chips */}
              <div className="space-y-2 border-t border-[#222225] pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#222225] bg-[#0a0a0a] font-mono text-xs font-semibold text-[#A1A1AA]">2</span>
                  <Label className="text-[#FAFAFA]">数据集 · Dataset</Label>
                  {datasetId ? <span className="font-mono text-xs text-[#A1A1AA] hidden md:inline">· 已选 {shortId(datasetId)}</span> : null}
                  <span className="ml-auto font-mono text-xs text-[#71717a]">{datasets.isLoading ? '加载中…' : `${datasetOptions.length} datasets`}</span>
                </div>
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input
                        value={datasetSearch}
                        onChange={(e) => setDatasetSearch(e.target.value)}
                        placeholder="搜索数据集 · 名称 / 格式 / ID"
                        aria-label="Search datasets"
                        className="h-8 rounded-none border-[#222225] bg-[#000] pl-8 font-mono text-xs focus-visible:ring-[#6366F1]"
                      />
                      <span aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-[#71717a]">⌕</span>
                    </div>
                    {datasetSearch ? (
                      <button
                        type="button"
                        onClick={() => setDatasetSearch('')}
                        className="inline-flex h-8 shrink-0 items-center rounded-full border border-[#222225] bg-[#111113] px-3 font-mono text-xs text-[#A1A1AA] hover:bg-[#0a0a0a] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none"
                      >
                        清空
                      </button>
                    ) : null}
                  </div>
                  {datasets.isLoading ? (
                    <div className="grid gap-2 md:grid-cols-2">
                      {[0, 1, 2, 3].map((i) => (
                        <div key={i} className="h-[56px] animate-pulse rounded-none border border-[#222225] bg-[#111113] motion-reduce:animate-none" />
                      ))}
                    </div>
                  ) : datasets.isError ? (
                    <div className="rounded-none border border-dashed border-[#222225] bg-[#000] p-3 font-mono text-xs text-[#A1A1AA]">
                      加载失败 · {datasets.error instanceof Error ? datasets.error.message : 'Failed'}
                      <button type="button" onClick={() => datasets.refetch()} className="ml-2 inline-flex min-h-6 items-center rounded-full border border-[#222225] bg-[#111113] px-2.5 text-xs font-medium text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">重试</button>
                    </div>
                  ) : filteredDatasets.length === 0 ? (
                    <div className="rounded-none border border-dashed border-[#222225] bg-[#000] p-4 text-center">
                      <p className="font-mono text-xs text-[#A1A1AA]">{datasetOptions.length === 0 ? '暂无数据集 · 请先在 Datasets 创建' : `无匹配 “${datasetSearch}”`}</p>
                    </div>
                  ) : (
                    <div className="grid max-h-[220px] gap-2 overflow-auto pr-1 md:grid-cols-2" role="group" aria-label="Select dataset">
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
                            className={`group flex w-full items-center justify-between gap-3 rounded-none border p-3 text-left motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] ${selected ? 'border-[#6366F1] bg-[#6366F1]/10' : 'border-[#222225] bg-[#000] hover:bg-[#0a0a0a] hover:border-[#2a2a2e]'}`}
                          >
                            <span className="min-w-0 flex-1">
                              <span className={`block truncate font-mono text-xs font-medium ${selected ? 'text-[#FAFAFA]' : 'text-[#FAFAFA] group-hover:text-[#FAFAFA]'}`}>{name}</span>
                              <span className="mt-0.5 block truncate font-mono text-xs text-[#A1A1AA]">{shortId(id)} · {fmt} · {rowCount} rows</span>
                            </span>
                            <span className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs ${selected ? 'border-[#6366F1] bg-[#6366F1] text-white' : 'border-[#222225] bg-[#111113] text-[#71717a] group-hover:border-[#3f3f46]'}`} aria-hidden="true">
                              {selected ? '✓' : '·'}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                  {datasetId ? (
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs text-[#A1A1AA]">
                      <span>已选</span>
                      <CopyableId id={datasetId} />
                      <button type="button" onClick={() => setDatasetId('')} className="ml-1 inline-flex h-6 items-center rounded-full border border-[#222225] bg-[#111113] px-2.5 text-xs text-[#A1A1AA] hover:bg-[#0a0a0a] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">清除</button>
                    </div>
                  ) : (
                    <span className="block font-mono text-xs leading-none text-[#A1A1AA]">选择一个数据集 · 显示 rowCount / 格式 预览；手动输入在高级中</span>
                  )}
                </div>
              </div>

              {/* Row 3: method chips + gpuType + gpuCount — always visible */}
              <div className="space-y-3 border-t border-[#222225] pt-4">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#222225] bg-[#0a0a0a] font-mono text-xs font-semibold text-[#A1A1AA]">3</span>
                  <Label className="text-[#FAFAFA]">方法与算力 · Method + GPU</Label>
                  <span className="ml-auto hidden font-mono text-xs text-[#71717a] md:inline">推荐标记 · 不阻断提交</span>
                </div>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <span className="block font-mono text-xs font-medium tracking-tight text-[#A1A1AA]">method</span>
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Training method">
                      {METHOD_ORDER.map((m) => {
                        const isSelected = method === m
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setMethod(m)}
                            aria-pressed={isSelected}
                            className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] ${isSelected ? 'border-[#6366F1] bg-[#6366F1] text-white hover:bg-[#6366F1]/90' : 'border-[#222225] bg-[#111113] text-[#A1A1AA] hover:bg-[#0a0a0a] hover:text-[#FAFAFA] hover:border-[#3f3f46]'}`}
                            title={METHOD_TITLES[m] ?? m}
                          >
                            {m}
                            <span className={`hidden text-xs leading-none md:inline ${isSelected ? 'text-white/70' : 'text-[#71717a]'}`}>{METHOD_TITLES[m] ?? ''}</span>
                          </button>
                        )
                      })}
                    </div>
                    <span className="block font-mono text-xs leading-none text-[#71717a]">选择微调方法 · 影响推荐 GPU</span>
                  </div>

                  <div className="grid gap-3 md:grid-cols-[1fr_140px_1fr]">
                    <div className="space-y-1.5">
                      <Label htmlFor="gpuType">gpuType</Label>
                      <Select
                        id="gpuType"
                        value={gpuType}
                        onChange={(e) => setGpuType(e.target.value)}
                        aria-label="GPU type"
                        className="h-9 rounded-none border-[#222225] bg-[#111113] font-mono text-xs text-[#FAFAFA] focus-visible:ring-[#6366F1]"
                      >
                        {catalogTypes.map((g) => {
                          const isRec = recommendedForMethod.includes(g.name)
                          const labelBase = g.vramGb != null && g.price != null ? `${g.name} · ${g.vramGb}GB · ¥${g.price}/s` : g.name
                          return (
                            <option key={g.name} value={g.name}>
                              {isRec ? `${labelBase} · 推荐` : labelBase}
                            </option>
                          )
                        })}
                      </Select>
                      <span className="flex items-center gap-1.5 font-mono text-xs leading-4 text-[#A1A1AA]" aria-live="polite">
                        <span aria-hidden="true" className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${isRecommendedGpu ? 'bg-[#6366F1]' : 'bg-[#A1A1AA]'}`} />
                        {gpuHint}
                        {isRecommendedGpu ? <span className="inline-flex items-center rounded-full border border-[#6366F1]/20 bg-[#6366F1]/10 px-1.5 py-0 font-mono text-xs leading-none text-[#6366F1]">推荐</span> : null}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="gpuCount">gpuCount</Label>
                      <Select
                        id="gpuCount"
                        value={String(gpuCount === '' ? 1 : gpuCount)}
                        onChange={(e) => setGpuCount(Number(e.target.value) as never)}
                        aria-label="GPU count"
                        className="h-9 rounded-none border-[#222225] bg-[#111113] font-mono text-xs text-[#FAFAFA] focus-visible:ring-[#6366F1]"
                      >
                        {[1, 2, 4, 8].map((n) => (
                          <option key={n} value={String(n)}>
                            {n}
                          </option>
                        ))}
                      </Select>
                      <span className="block font-mono text-xs leading-none text-[#A1A1AA]">1 · 2 · 4 · 8</span>
                    </div>

                    <div className="flex items-end">
                      <Button onClick={() => submit.mutate()} loading={submit.isPending} disabled={!canSubmit} className="w-full rounded-full focus-visible:ring-[#6366F1] focus-visible:ring-offset-[#000]">
                        Submit
                      </Button>
                    </div>
                  </div>
                  <p className="font-mono text-xs leading-4 text-[#71717a]">⌘+Enter 快速提交 · 推荐不阻断提交，提交时仍校验服务端配额与校验</p>
                </div>
              </div>

              {/* Advanced disclosure — hides custom gpuType free-text, FALLBACK details, manual ULID inputs, state filter fallback */}
              <div className="border-t border-[#222225] pt-3">
                <button
                  type="button"
                  onClick={() => setAdvancedOpen((v) => !v)}
                  aria-expanded={advancedOpen}
                  aria-controls="training-advanced"
                  className="inline-flex min-h-8 w-full items-center justify-between rounded-none border border-[#222225] bg-[#000] px-3 py-2 font-mono text-xs text-[#A1A1AA] hover:bg-[#0a0a0a] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
                >
                  <span className="inline-flex items-center gap-2">
                    <span aria-hidden="true" className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full border ${advancedOpen ? 'bg-[#6366F1] border-[#6366F1]' : 'bg-transparent border-[#A1A1AA]'}`} />
                    高级 · Advanced {advancedOpen ? '— 收起' : '— 展开手动输入 / 自定义 GPU / 完整筛选'}
                  </span>
                  <span aria-hidden="true" className="ml-2 text-[#71717a]">{advancedOpen ? '−' : '+'}</span>
                </button>

                {advancedOpen ? (
                  <div id="training-advanced" className="mt-3 space-y-4 rounded-none border border-[#222225] bg-[#000] p-3">
                    {/* manual ULID inputs fallback */}
                    <div className="space-y-2">
                      <p className="font-mono text-xs font-medium text-[#FAFAFA]">手动输入 · Manual ULID fallback</p>
                      <div className="grid gap-3 md:grid-cols-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="baseModelId-manual">baseModelId (手动)</Label>
                          <Input
                            id="baseModelId-manual"
                            value={baseModelId}
                            onChange={(e) => {
                              setBaseModelId(e.target.value)
                              setBaseVersionId('')
                            }}
                            placeholder="model ULID"
                            className="font-mono text-xs focus-visible:ring-[#6366F1]"
                          />
                          <span className="block font-mono text-xs leading-none text-[#A1A1AA]">粘贴 ULID · 自动清空版本</span>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="baseVersionId-manual">baseVersionId (手动)</Label>
                          <Input
                            id="baseVersionId-manual"
                            value={baseVersionId}
                            onChange={(e) => setBaseVersionId(e.target.value)}
                            placeholder="version ULID"
                            className="font-mono text-xs focus-visible:ring-[#6366F1]"
                            disabled={!baseModelId}
                          />
                          <span className="block font-mono text-xs leading-none text-[#A1A1AA]">可用版本 · 可粘贴</span>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="datasetId-manual">datasetId (手动)</Label>
                          <Input
                            id="datasetId-manual"
                            value={datasetId}
                            onChange={(e) => setDatasetId(e.target.value)}
                            placeholder="dataset ULID"
                            className="font-mono text-xs focus-visible:ring-[#6366F1]"
                          />
                          <span className="block font-mono text-xs leading-none text-[#A1A1AA]">粘贴或上方卡片选择</span>
                        </div>
                      </div>
                    </div>

                    {/* custom gpuType free-text + FALLBACK details + gpuCount full range */}
                    <div className="grid gap-3 border-t border-[#222225] pt-3 md:grid-cols-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="gpuType-custom">Custom gpuType</Label>
                        <Input
                          id="gpuType-custom"
                          value={gpuType}
                          onChange={(e) => setGpuType(e.target.value)}
                          placeholder="A100-80G"
                          className="font-mono text-xs focus-visible:ring-[#6366F1]"
                        />
                        <span className="block font-mono text-xs leading-none text-[#A1A1AA]">自由文本 · 覆盖上方选择</span>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="gpuCount-custom">gpuCount (1–32)</Label>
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
                          className="focus-visible:ring-[#6366F1]"
                        />
                        <span className="block font-mono text-xs leading-none text-[#A1A1AA]">完整 1–32 · 上方快捷 1/2/4/8</span>
                      </div>
                      <div className="space-y-1.5">
                        <span className="block font-mono text-xs font-medium tracking-tight text-[#A1A1AA]">可用 GPU (FALLBACK)</span>
                        <details className="group rounded-none border border-[#222225] bg-[#111113] px-3 py-2">
                          <summary className="cursor-pointer list-none font-mono text-xs text-[#A1A1AA] underline decoration-dotted underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">展开 FALLBACK_GPU_TYPES</summary>
                          <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Fallback GPU types">
                            {FALLBACK_GPU_TYPES.map((n) => (
                              <span key={n} className="inline-flex items-center rounded-full border border-[#222225] bg-[#000] px-2 py-0.5 font-mono text-xs text-[#A1A1AA]">
                                {n}
                              </span>
                            ))}
                          </div>
                          <p className="mt-2 font-mono text-xs leading-4 text-[#71717a]">catalog 为空时回退到此列表 · 实际以 /gpu/catalog 为准</p>
                        </details>
                      </div>
                    </div>

                    {/* state filter fallback — original Select */}
                    <div className="space-y-1.5 border-t border-[#222225] pt-3">
                      <Label htmlFor="training-state-select-advanced">服务端状态筛选 · Server state filter</Label>
                      <Select
                        id="training-state-select-advanced"
                        value={filterState}
                        onChange={(e) => setFilterState(e.target.value)}
                        className="h-9 w-full max-w-[320px] rounded-none border-[#222225] bg-[#111113] font-mono text-xs text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:ring-[#6366F1]"
                        aria-label="Filter by state (server)"
                      >
                        <option value="">All states (server)</option>
                        <optgroup label="Active (7)">
                          {ACTIVE_STATES.map((s) => {
                            const c = stateCounts.get(s) ?? 0
                            return (
                              <option key={s} value={s}>
                                {c > 0 ? `${s} (${c})` : s}
                              </option>
                            )
                          })}
                        </optgroup>
                        <optgroup label="Terminal (3)">
                          {TERMINAL_STATES.map((s) => {
                            const c = stateCounts.get(s) ?? 0
                            return (
                              <option key={s} value={s}>
                                {c > 0 ? `${s} (${c})` : s}
                              </option>
                            )
                          })}
                        </optgroup>
                      </Select>
                      <span className="block font-mono text-xs leading-4 text-[#A1A1AA]">服务端 ?state 参数 · 上方芯片为客户端快速筛选，二者可叠加</span>
                    </div>
                  </div>
                ) : null}
              </div>

              {err && (
                <div className={`rounded-none p-3 text-sm ${isQuotaError ? 'border border-dashed border-[#222225] bg-[#000] text-[#FAFAFA]' : 'border border-[#ef4444]/20 bg-[#ef4444]/10 text-[#ef4444]'}`}>
                  <span className="font-mono text-xs break-all">{err}</span>
                  {isQuotaError && (
                    <div className="mt-1.5 rounded-none border border-dashed border-[#222225] bg-[#000] px-2.5 py-2 font-mono text-xs leading-5 text-[#A1A1AA]">
                      QUOTA_EXCEEDED / NO_CAPACITY — choose other <code className="rounded-none bg-[#0a0a0a] px-1 py-0.5 font-mono text-xs">gpuType</code> or retry · gated by queue-policy FIFO + entitlements
                    </div>
                  )}
                </div>
              )}
              {!err && (
                <div className="rounded-none border border-dashed border-[#222225] bg-[#000] px-3 py-2 text-xs leading-relaxed text-[#A1A1AA]">
                  Job status updates automatically every {TRAINING_POLL_MS}ms while queued → completed. Output version is created when training completes.
                </div>
              )}
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>

        {/* list states */}
        {list.isLoading ? (
          <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
            {[0, 1, 2].map((i) => (
              <BlueprintGridCell key={i} className="bg-[#111113] p-4">
                <div className="flex items-center gap-4">
                  <span className="h-4 w-8 shrink-0 animate-pulse rounded-full bg-[#222225] motion-reduce:animate-none" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-40 animate-pulse rounded-full bg-[#222225] motion-reduce:animate-none" />
                    <div className="h-3 w-56 animate-pulse rounded-full bg-[#222225] motion-reduce:animate-none" />
                  </div>
                </div>
              </BlueprintGridCell>
            ))}
          </BlueprintGrid>
        ) : list.isError ? (
          <div className="border border-dashed border-[#222225] bg-[#000] p-6 text-center">
            <p className="font-mono text-sm font-medium text-[#FAFAFA]">Failed to load jobs</p>
            <p className="mt-1 font-mono text-xs leading-5 text-[#A1A1AA]">The training queue could not be fetched. Check org scope and retry.</p>
            <p className="mt-1 font-mono text-xs break-all text-[#A1A1AA]">{list.error instanceof Error ? list.error.message : 'Failed'}</p>
            <button type="button" onClick={() => list.refetch()} className="mt-3 inline-flex min-h-8 items-center rounded-full border border-[#222225] bg-[#111113] px-4 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">Retry</button>
          </div>
        ) : jobs.length === 0 ? (
          filterState || groupFilter !== 'all' ? (
            <div className="border border-dashed border-[#222225] bg-[#000] p-6 text-center">
              <p className="font-mono text-sm font-medium text-[#FAFAFA]">无匹配任务 · No matching jobs</p>
              <p className="mt-1 text-xs leading-5 text-[#A1A1AA]">No jobs in {filterState ? `state “${filterState}”` : groupFilter !== 'all' ? `group “${groupFilter}”` : 'this filter'} — try another filter or clear to see all.</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => setFilterState('')} className="inline-flex min-h-8 items-center rounded-full border border-[#222225] bg-[#111113] px-4 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">清除服务端筛选</button>
                <button type="button" onClick={() => setGroupFilter('all')} className="inline-flex min-h-8 items-center rounded-full border border-[#222225] bg-[#111113] px-4 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">清除客户端筛选</button>
              </div>
            </div>
          ) : (
            <div className="border border-dashed border-[#222225] bg-[#000] p-8 text-center">
              <p className="font-mono text-sm font-medium text-[#FAFAFA]">暂无训练任务 · No jobs yet</p>
              <p className="mt-1 max-w-[60ch] mx-auto text-xs leading-5 text-[#A1A1AA]">Select a validated baseVersion + dataset, then submit your first training job. The queue is FIFO — output version appears when the job reaches completed.</p>
              <button type="button" onClick={() => document.getElementById('training-model-select')?.focus()} className="mt-4 inline-flex min-h-9 items-center rounded-full bg-[#FAFAFA] px-5 text-xs font-medium tabular-nums text-[#000] hover:bg-[#FAFAFA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">去提交任务 · Submit first job</button>
            </div>
          )
        ) : filteredJobs.length === 0 ? (
          <div className="border border-dashed border-[#222225] bg-[#000] p-6 text-center">
            <p className="font-mono text-sm font-medium text-[#FAFAFA]">无匹配任务 · No matching jobs</p>
            <p className="mt-1 text-xs leading-5 text-[#A1A1AA]">客户端筛选 “{groupFilter}” 无结果 · 共 {count} 任务</p>
            <button type="button" onClick={() => setGroupFilter('all')} className="mt-3 inline-flex min-h-8 items-center rounded-full border border-[#222225] bg-[#111113] px-4 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">清除筛选 · Clear filter</button>
          </div>
        ) : (
          <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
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
                    <Badge variant={stateBadge(jState) as never} className="font-mono text-xs tabular-nums">
                      {jState}
                    </Badge>
                    <span className="font-mono text-xs tabular-nums text-[#A1A1AA]">{String(jr.gpuType ?? '—')}×{String(jr.gpuCount ?? '—')}</span>
                    <span aria-hidden="true" className="text-[#A1A1AA]">·</span>
                    <span className="font-mono text-xs text-[#A1A1AA]">{jMethod}</span>
                    <span className="ml-1 inline-flex items-center gap-1">
                      <Link to={`/training/${jId}`} onClick={(e) => e.stopPropagation()} className="inline-flex h-7 items-center rounded-full border border-[#222225] bg-[#111113] px-3 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">
                        Detail
                      </Link>
                      {canCancel && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            setConfirmCancelId(jId)
                          }}
                          className="inline-flex h-7 items-center rounded-full border border-[#222225] bg-[#111113] px-3 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none"
                        >
                          Cancel
                        </button>
                      )}
                      {canResume && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            resume.mutate(jId)
                          }}
                          className="inline-flex h-7 items-center rounded-full border border-[#222225] bg-[#111113] px-3 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none"
                        >
                          Resume
                        </button>
                      )}
                    </span>
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1 font-mono text-xs">
                    <span>base</span> <CopyableId id={jr.baseModelId} /> <span>/</span> <CopyableId id={jr.baseVersionId} /> <span aria-hidden="true">·</span> <span>dataset</span> <CopyableId id={jr.datasetId} />
                    {jr.outputVersionId ? (
                      <>
                        <span aria-hidden="true">→</span> <span>output</span> <CopyableId id={jr.outputVersionId} />
                      </>
                    ) : null}
                    {jr.error ? <span className="break-all text-[#ef4444]">{String(jr.error)}</span> : null}
                  </span>
                </NumberedRow>
              )
            })}
          </BlueprintGrid>
        )}
      </div>

      <ConfirmDialog
        open={!!confirmCancelId}
        onOpenChange={(open) => {
          if (!open) setConfirmCancelId(null)
        }}
        title="Cancel training job?"
        description={`Cancel job ${confirmCancelId ?? ''}? This stops training immediately and marks the job as cancelling → cancelled. Any progress may be lost and cannot be resumed automatically. Output version will not be created.`}
        confirmText="Cancel job"
        cancelText="Keep running"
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
