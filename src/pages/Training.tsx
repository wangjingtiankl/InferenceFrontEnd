import { useState, useMemo } from 'react'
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
  const [method, setMethod] = useState<TrainingJob['method']>('lora')
  const [gpuType, setGpuType] = useState('A100-80G')
  const [gpuCount, setGpuCount] = useState<number | ''>(1)
  const [err, setErr] = useState<string | null>(null)
  const [errCode, setErrCode] = useState<string | null>(null)
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null)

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

  const catalogTypes = useMemo((): Array<{ name: string; vramGb?: number; price?: number }> => {
    const parsed = extractGpuTypes(gpuCatalog.data as unknown)
    if (parsed.length) return parsed
    return FALLBACK_GPU_TYPES.map((n) => ({ name: n }))
  }, [gpuCatalog.data])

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
        {/* header — title + filter + live indicator reserved without shift */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222225] bg-[#111113] px-4 py-4">
          <h1 className="font-mono text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-none tracking-[-0.02em] text-[#FAFAFA] text-balance">训练 Training</h1>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Select value={filterState} onChange={(e) => setFilterState(e.target.value)} className="h-9 w-44 rounded-full border-[#222225] bg-[#111113] text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:ring-[#6366F1]" aria-label="Filter by state">
              <option value="">All states</option>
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

        {/* submit — blueprint grid */}
        <BlueprintGrid cols={1} className="gap-px bg-[#222225] border-0">
          <BlueprintGridCell className="bg-[#111113] p-4">
            <div className="space-y-3" onKeyDown={handleCardKeyDown}>
              <div>
                <h2 className="font-mono text-sm font-bold leading-none tracking-tight text-[#FAFAFA]">Submit job</h2>
                <p className="mt-1 text-xs leading-4 text-[#A1A1AA]">Submit a new training job · queued → provisioning → initializing → running → checkpointing → finalizing → completed. Polls every {TRAINING_POLL_MS}ms while active.</p>
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="baseModelId">baseModelId</Label>
                  <Input id="baseModelId" list="baseModel-datalist" value={baseModelId} onChange={(e) => { setBaseModelId(e.target.value); setBaseVersionId('') }} placeholder="model id" className="font-mono text-xs focus-visible:ring-[#6366F1]" />
                  <datalist id="baseModel-datalist">
                    {modelOptions.map((m) => {
                      const id = String((m as unknown as Record<string, unknown>).id ?? '')
                      const name = String((m as unknown as Record<string, unknown>).name ?? id)
                      return <option key={id || name} value={id} label={`${name} · ${shortId(id)}`} />
                    })}
                  </datalist>
                  <span className="block font-mono text-xs leading-none text-[#A1A1AA]">Paste ULID or pick from org cache · auto-clears version</span>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="baseVersionId">baseVersionId</Label>
                  <Input id="baseVersionId" list="baseVersion-datalist" value={baseVersionId} onChange={(e) => setBaseVersionId(e.target.value)} placeholder="version id" className="font-mono text-xs focus-visible:ring-[#6366F1]" disabled={!baseModelId} />
                  <datalist id="baseVersion-datalist">
                    {versionOptions.map((v) => {
                      const id = String((v as unknown as Record<string, unknown>).id ?? '')
                      return <option key={id} value={id} label={`${shortId(id)} · available`} />
                    })}
                  </datalist>
                  <span className="block font-mono text-xs leading-none text-[#A1A1AA]">Available versions only</span>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="datasetId">datasetId</Label>
                  <Input id="datasetId" list="dataset-datalist" value={datasetId} onChange={(e) => setDatasetId(e.target.value)} placeholder="from Datasets" className="font-mono text-xs focus-visible:ring-[#6366F1]" />
                  <datalist id="dataset-datalist">
                    {datasetOptions.map((d) => {
                      const id = String((d as unknown as Record<string, unknown>).id ?? '')
                      const name = String((d as unknown as Record<string, unknown>).name ?? id)
                      return <option key={id || name} value={id} label={name} />
                    })}
                  </datalist>
                  <span className="block font-mono text-xs leading-none text-[#A1A1AA]">Paste ULID or pick from Datasets</span>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="method">method</Label>
                  <Select id="method" value={method} onChange={(e) => setMethod(e.target.value as TrainingJob['method'])} aria-label="Training method" className="focus-visible:ring-[#6366F1]">
                    <option value="sft" title="Supervised fine-tune">sft</option>
                    <option value="dpo" title="Direct preference optimization">dpo</option>
                    <option value="lora" title="LoRA adapter">lora</option>
                    <option value="qlora" title="Quantized LoRA">qlora</option>
                    <option value="full_ft" title="Full fine-tune">full_ft</option>
                    <option value="ppo" title="PPO RLHF">ppo</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="gpuType">gpuType</Label>
                  <Select id="gpuType" value={gpuType} onChange={(e) => setGpuType(e.target.value)} aria-label="GPU type" className="font-mono text-xs focus-visible:ring-[#6366F1]">
                    {catalogTypes.map((g) => {
                      const label = g.vramGb != null && g.price != null ? `${g.name} · ${g.vramGb}GB · ¥${g.price}/s` : g.name
                      return (
                        <option key={g.name} value={g.name}>
                          {label}
                        </option>
                      )
                    })}
                  </Select>
                  <details className="group">
                    <summary className="cursor-pointer font-mono text-xs text-[#A1A1AA] underline decoration-dotted underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">Custom gpuType</summary>
                    <Input value={gpuType} onChange={(e) => setGpuType(e.target.value)} placeholder="A100-80G" className="mt-1 font-mono text-xs focus-visible:ring-[#6366F1]" />
                  </details>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="gpuCount">gpuCount</Label>
                  <Input
                    id="gpuCount"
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
                </div>
                <div className="flex items-end">
                  <Button onClick={() => submit.mutate()} loading={submit.isPending} disabled={!canSubmit} className="w-full rounded-full focus-visible:ring-[#6366F1]">
                    Submit
                  </Button>
                </div>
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
          filterState ? (
            <div className="border border-dashed border-[#222225] bg-[#000] p-6 text-center">
              <p className="font-mono text-sm font-medium text-[#FAFAFA]">无匹配任务 · No matching jobs</p>
              <p className="mt-1 text-xs leading-5 text-[#A1A1AA]">No jobs in state “{filterState}” — try another filter or clear to see all.</p>
              <button type="button" onClick={() => setFilterState('')} className="mt-3 inline-flex min-h-8 items-center rounded-full border border-[#222225] bg-[#111113] px-4 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">清除筛选 · Clear filter</button>
            </div>
          ) : (
            <div className="border border-dashed border-[#222225] bg-[#000] p-8 text-center">
              <p className="font-mono text-sm font-medium text-[#FAFAFA]">暂无训练任务 · No jobs yet</p>
              <p className="mt-1 max-w-[60ch] mx-auto text-xs leading-5 text-[#A1A1AA]">Select a validated baseVersion + dataset, then submit your first training job. The queue is FIFO — output version appears when the job reaches completed.</p>
              <button type="button" onClick={() => document.getElementById('baseModelId')?.focus()} className="mt-4 inline-flex min-h-9 items-center rounded-full bg-[#FAFAFA] px-5 text-xs font-medium tabular-nums text-[#000] hover:bg-[#FAFAFA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">去提交任务 · Submit first job</button>
            </div>
          )
        ) : (
          <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
            {jobs.map((j, idx) => {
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
