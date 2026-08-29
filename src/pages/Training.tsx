import { useState, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import type { TrainingJob, Dataset, Model, ModelVersion } from '@/types/api'
import { TRAINING_POLL_MS } from '@/lib/constants'

function safeSlice(v: unknown): string {
  const s = String(v ?? '')
  if (s.length <= 8) return s
  return `${s.slice(0, 4)}…${s.slice(-4)}`
}
function safeDate(v: unknown): string {
  if (v == null || v === '') return '—'
  try {
    const d = new Date(String(v))
    if (Number.isNaN(d.getTime())) return String(v)
    return `${d.toLocaleString('en-US', { timeZone: 'UTC', hour12: false })} UTC`
  } catch {
    return String(v ?? '—')
  }
}
function pickArray(raw: unknown, key: string): unknown[] {
  if (raw == null) return []
  if (Array.isArray(raw)) return raw
  if (typeof raw !== 'object') return []
  const r = raw as Record<string, unknown>
  if (Array.isArray(r[key])) return r[key] as unknown[]
  if ('data' in r) {
    const d = r.data
    if (Array.isArray(d)) return d as unknown[]
    if (d && typeof d === 'object') {
      const dr = d as Record<string, unknown>
      if (Array.isArray(dr[key])) return dr[key] as unknown[]
      if (Array.isArray(dr.data)) return dr.data as unknown[]
      if (dr.data && typeof dr.data === 'object') {
        const inner = dr.data as Record<string, unknown>
        if (Array.isArray(inner[key])) return inner[key] as unknown[]
        if (Array.isArray(inner.data)) return inner.data as unknown[]
      }
    }
  }
  return []
}
function extractModels(raw: unknown): Model[] {
  return pickArray(raw, 'models') as Model[]
}
function extractVersions(raw: unknown): ModelVersion[] {
  return pickArray(raw, 'versions') as ModelVersion[]
}
function extractJobs(raw: unknown): TrainingJob[] {
  return pickArray(raw, 'jobs') as TrainingJob[]
}
function extractDatasets(raw: unknown): Dataset[] {
  return pickArray(raw, 'datasets') as Dataset[]
}

const ACTIVE_TRAINING_STATES: Record<string, true> = {
  queued: true,
  provisioning: true,
  initializing: true,
  running: true,
  checkpointing: true,
  finalizing: true,
  cancelling: true,
}

const ALL_STATES: TrainingJob['state'][] = [
  'queued',
  'provisioning',
  'initializing',
  'running',
  'checkpointing',
  'finalizing',
  'completed',
  'failed',
  'cancelling',
  'cancelled',
]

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
  // direct string array
  if (Array.isArray(raw) && raw.every((x) => typeof x === 'string')) {
    return (raw as string[]).map((s) => ({ name: s }))
  }
  const candidates: unknown[] = []
  // try pickArray for several keys
  for (const k of ['gpuTypes', 'types', 'gpus', 'catalog']) {
    const arr = pickArray(raw, k)
    if (arr.length) candidates.push(...arr)
    // also check data[k]
    if (raw && typeof raw === 'object' && 'data' in (raw as Record<string, unknown>)) {
      const d = (raw as Record<string, unknown>).data
      if (d && typeof d === 'object') {
        const dr = d as Record<string, unknown>
        if (Array.isArray(dr[k])) candidates.push(...(dr[k] as unknown[]))
      }
    }
  }
  // if raw itself is array of objects
  if (Array.isArray(raw) && raw.length && typeof raw[0] === 'object') candidates.push(...raw)
  // if raw is object with gpuTypes directly
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const r = raw as Record<string, unknown>
    if (Array.isArray(r.gpuTypes)) candidates.push(...(r.gpuTypes as unknown[]))
    if (Array.isArray(r.types)) candidates.push(...(r.types as unknown[]))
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
  // dedupe by name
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
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const list = useQuery({
    queryKey: ['training-jobs', activeOrgId, filterState],
    queryFn: () =>
      apiFetch<unknown>('/training/jobs', {
        orgId: activeOrgId ?? undefined,
        params: filterState ? { state: filterState } : undefined,
      } as never),
    enabled: !!activeOrgId,
    refetchInterval: (q) => {
      const jobs = extractJobs(q.state.data as unknown)
      const hasActive = jobs.some((j) => !!ACTIVE_TRAINING_STATES[String((j as unknown as Record<string, unknown>).state ?? '')])
      return hasActive ? TRAINING_POLL_MS : false
    },
  })

  const datasets = useQuery({
    queryKey: ['datasets', activeOrgId],
    queryFn: () => apiFetch<unknown>('/datasets', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const modelsQ = useQuery({
    queryKey: ['models', activeOrgId],
    queryFn: () => apiFetch<unknown>('/models', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const versionsQ = useQuery({
    queryKey: ['model-versions', baseModelId, activeOrgId],
    queryFn: () => apiFetch<unknown>(`/models/${baseModelId}/versions`, { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId && !!baseModelId,
  })

  const gpuCatalog = useQuery({
    queryKey: ['gpu-catalog', activeOrgId],
    queryFn: async () => {
      // try /gpu/catalog then fallback /gpu/types, swallow 404
      try {
        const r = await apiFetch<unknown>('/gpu/catalog', { orgId: activeOrgId ?? undefined } as never)
        return r
      } catch {
        try {
          const r2 = await apiFetch<unknown>('/gpu/types', { orgId: activeOrgId ?? undefined } as never)
          return r2
        } catch {
          return null
        }
      }
    },
    enabled: !!activeOrgId,
  })

  const submit = useMutation({
    mutationFn: () => {
      const coercedGpuCount = gpuCount === '' ? 1 : clampGpuCount(gpuCount)
      return apiFetch<{ job: TrainingJob }>('/training/jobs', {
        method: 'POST',
        body: JSON.stringify({ orgId: activeOrgId, baseModelId, baseVersionId, datasetId, method, gpuType, gpuCount: coercedGpuCount }),
      })
    },
    onSuccess: () => {
      setErr(null)
      setErrCode(null)
      void qc.invalidateQueries({ queryKey: ['training-jobs', activeOrgId] })
    },
    onError: (e) => {
      if (e instanceof ApiError) {
        setErr(`${e.code}: ${e.message}`)
        setErrCode(e.code)
      } else if (e instanceof Error) {
        setErr(e.message)
        setErrCode(null)
      } else {
        setErr('Submit failed')
        setErrCode(null)
      }
    },
  })

  const cancel = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/training/jobs/${id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ orgId: activeOrgId }),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['training-jobs', activeOrgId] }),
  })

  const resume = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/training/jobs/${id}/resume`, {
        method: 'POST',
        body: JSON.stringify({ orgId: activeOrgId }),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['training-jobs', activeOrgId] }),
    onError: (e) => {
      if (e instanceof ApiError) {
        setErr(`${e.code}: ${e.message} — OOM is non-recoverable, resumeCount may be exceeded`)
        setErrCode(e.code)
      } else if (e instanceof Error) {
        setErr(e.message)
        setErrCode(null)
      } else {
        setErr('Resume failed')
        setErrCode(null)
      }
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
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-[oklch(0.21_0.015_55)] text-balance">
            训练 Training
          </h1>
          <Badge variant="outline" className="shrink-0 font-mono text-xs">
            0 jobs
          </Badge>
        </div>
        <Card className="border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] shadow-none">
          <CardContent className="p-8 text-center">
            <p className="font-serif text-sm font-medium text-[oklch(0.21_0.015_55)]">No organization selected</p>
            <p className="mt-1 font-mono text-xs text-[oklch(0.50_0.02_55)]">
              Select an org to list and submit training jobs — every request is scoped by <span className="font-mono">?orgId=</span> — every request carries orgId as query param.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const jobs = extractJobs(list.data as unknown)
  const count = jobs.length
  const datasetOptions = extractDatasets(datasets.data as unknown)
  const modelOptions = extractModels(modelsQ.data as unknown)
  const versionOptions = extractVersions(versionsQ.data as unknown).filter(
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

  return (
    <div className="space-y-6">
      {/* Header serif Display '训练 Training' with Filter Select state + Badge count */}
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-[oklch(0.21_0.015_55)] text-balance">
          训练 Training
        </h1>
        <div className="flex shrink-0 items-center gap-2">
          <Select
            value={filterState}
            onChange={(e) => setFilterState(e.target.value)}
            className="h-9 w-44"
            aria-label="Filter by state"
          >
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
          <Badge variant="outline" className="font-mono text-xs">
            {count} jobs
          </Badge>
        </div>
      </div>

      {/* Card Submit: grid md:grid-cols-3 base ids + dataset, grid md:grid-cols-4 method/gpu */}
      <Card>
        <CardHeader>
          <CardTitle>Submit job</CardTitle>
          <CardDescription>Submit a new training job. Progress tracks automatically.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3" onKeyDown={handleCardKeyDown}>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="baseModelId">baseModelId</Label>
              <Input
                id="baseModelId"
                list="baseModel-datalist"
                value={baseModelId}
                onChange={(e) => {
                  setBaseModelId(e.target.value)
                  setBaseVersionId('')
                }}
                placeholder="model id"
                className="font-mono text-xs"
              />
              <datalist id="baseModel-datalist">
                {modelOptions.map((m) => {
                  const id = String((m as unknown as Record<string, unknown>).id ?? '')
                  const name = String((m as unknown as Record<string, unknown>).name ?? id)
                  return <option key={id || name} value={id} label={`${name} · ${safeSlice(id)}`} />
                })}
              </datalist>
              <span className="block font-mono text-xs leading-none text-[oklch(0.50_0.02_55)]">
                Paste ULID or pick from org cache <span aria-hidden="true">·</span> auto-clears version
              </span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="baseVersionId">baseVersionId</Label>
              <Input
                id="baseVersionId"
                list="baseVersion-datalist"
                value={baseVersionId}
                onChange={(e) => setBaseVersionId(e.target.value)}
                placeholder="version id"
                className="font-mono text-xs"
                disabled={!baseModelId}
              />
              <datalist id="baseVersion-datalist">
                {versionOptions.map((v) => {
                  const id = String((v as unknown as Record<string, unknown>).id ?? '')
                  return <option key={id} value={id} label={`${safeSlice(id)} · available`} />
                })}
              </datalist>
              <span className="block font-mono text-xs leading-none text-[oklch(0.50_0.02_55)]">Available versions only</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="datasetId">datasetId</Label>
              <Input
                id="datasetId"
                list="dataset-datalist"
                value={datasetId}
                onChange={(e) => setDatasetId(e.target.value)}
                placeholder="from Datasets"
                className="font-mono text-xs"
              />
              <datalist id="dataset-datalist">
                {datasetOptions.map((d) => {
                  const id = String((d as unknown as Record<string, unknown>).id ?? '')
                  const name = String((d as unknown as Record<string, unknown>).name ?? id)
                  return <option key={id || name} value={id} label={name} />
                })}
              </datalist>
              <span className="block font-mono text-xs leading-none text-[oklch(0.50_0.02_55)]">
                Paste ULID or pick from Datasets
              </span>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="method">method</Label>
              <Select id="method" value={method} onChange={(e) => setMethod(e.target.value as TrainingJob['method'])} aria-label="Training method">
                <option value="sft" title="Supervised fine-tune">
                  sft
                </option>
                <option value="dpo" title="Direct preference optimization">
                  dpo
                </option>
                <option value="lora" title="LoRA adapter">
                  lora
                </option>
                <option value="qlora" title="Quantized LoRA">
                  qlora
                </option>
                <option value="full_ft" title="Full fine-tune">
                  full_ft
                </option>
                <option value="ppo" title="PPO RLHF">
                  ppo
                </option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gpuType">gpuType</Label>
              <Select
                id="gpuType"
                value={gpuType}
                onChange={(e) => setGpuType(e.target.value)}
                aria-label="GPU type"
                className="font-mono text-xs"
              >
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
                <summary className="cursor-pointer font-mono text-xs text-[oklch(0.50_0.02_55)] underline decoration-dotted underline-offset-2">
                  Custom gpuType
                </summary>
                <Input
                  value={gpuType}
                  onChange={(e) => setGpuType(e.target.value)}
                  placeholder="A100-80G"
                  className="mt-1 font-mono text-xs"
                />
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
              />
            </div>
            <div className="flex items-end">
              <Button onClick={() => submit.mutate()} disabled={!canSubmit} className="w-full">
                {submit.isPending ? 'Submitting…' : 'Submit'}
              </Button>
            </div>
          </div>

          {err && (
            <div
              className={`rounded p-3 text-sm ${isQuotaError ? 'border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] text-[oklch(0.42_0.015_55)]' : 'border border-red-200 bg-red-50 text-red-700'}`}
            >
              <span className="font-mono text-xs break-all">{err}</span>
              {isQuotaError && (
                <div className="mt-1.5 rounded border border-dashed border-[oklch(0.88_0.01_75)] bg-white px-2.5 py-2 font-mono text-xs text-[oklch(0.50_0.02_55)]">
                  QUOTA_EXCEEDED / NO_CAPACITY — choose other <code>gpuType</code> or retry <span aria-hidden="true">·</span> gated by queue-policy FIFO + entitlements
                </div>
              )}
            </div>
          )}
          {!err && (
            <div className="rounded border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] px-3 py-2 text-xs leading-relaxed text-[oklch(0.50_0.02_55)]">
              Job status updates automatically. Output version is created when training completes.
            </div>
          )}
        </CardContent>
      </Card>

      {/* List */}
      {list.isLoading ? (
        <div className="space-y-2" aria-live="polite">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)]" />
          ))}
        </div>
      ) : list.isError ? (
        <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {list.error instanceof Error ? list.error.message : 'Failed to load jobs'}
        </div>
      ) : jobs.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-zinc-500">
            <div className="mx-auto max-w-[60ch]">
              <p className="font-serif text-sm font-bold text-[oklch(0.21_0.015_55)]">No jobs yet</p>
              <p className="mt-1 text-xs leading-relaxed text-[oklch(0.50_0.02_55)]">Submit a job above — requires a dataset and a validated model version.</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2" aria-live="polite">
          {jobs.map((j, idx) => {
            const jr = j as unknown as Record<string, unknown>
            const jId = String(jr.id ?? `job-${idx}`)
            const jState = String(jr.state ?? 'unknown')
            const jMethod = String(jr.method ?? '—')
            const canCancel = ['queued', 'provisioning', 'initializing', 'running', 'checkpointing'].includes(jState)
            const canResume = jState === 'failed'
            return (
              <div
                key={jId}
                className="flex items-center justify-between gap-4 rounded border border-[oklch(0.92_0.01_75)] bg-white p-4 transition-colors hover:bg-[oklch(0.98_0.012_75)]"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/training/${jId}`}
                      title={jId}
                      className="shrink-0 truncate font-mono text-xs font-medium text-[oklch(0.21_0.015_55)] underline decoration-zinc-300 underline-offset-2 hover:decoration-zinc-600"
                    >
                      {jId}
                    </Link>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 px-2 font-mono text-xs"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(jId)
                          setCopiedId(jId)
                          setTimeout(() => setCopiedId((cur) => (cur === jId ? null : cur)), 1500)
                        } catch {
                          // ignore
                        }
                      }}
                      title={jId}
                      aria-label={`Copy job id ${jId}`}
                    >
                      {copiedId === jId ? 'Copied' : 'Copy'}
                    </Button>
                    <Badge variant="outline" className="font-mono text-xs">
                      {jMethod}
                    </Badge>
                    <Badge variant={stateBadge(jState) as never}>{jState}</Badge>
                    <span className="font-mono text-xs text-zinc-500">
                      {String(jr.gpuType ?? '—')}×{String(jr.gpuCount ?? '—')}
                    </span>
                  </div>
                  <div className="truncate font-mono text-xs text-zinc-600">
                    base <span className="font-mono" title={String(jr.baseModelId ?? '')}>{safeSlice(jr.baseModelId) || '—'}</span> /{' '}
                    <span className="font-mono" title={String(jr.baseVersionId ?? '')}>{safeSlice(jr.baseVersionId) || '—'}</span> · dataset{' '}
                    <span className="font-mono" title={String(jr.datasetId ?? '')}>{safeSlice(jr.datasetId) || '—'}</span>{' '}
                    {jr.outputVersionId ? (
                      <>
                        <span aria-hidden="true">→</span> output <span className="font-mono" title={String(jr.outputVersionId ?? '')}>{safeSlice(jr.outputVersionId)}</span>
                      </>
                    ) : null}
                  </div>
                  {jr.error ? <div className="break-all font-mono text-xs text-red-600">{String(jr.error)}</div> : null}
                  <div className="font-mono text-xs text-zinc-500">{safeDate(jr.createdAt)}</div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Link to={`/training/${jId}`}>
                    <Button size="sm" variant="outline">
                      Detail
                    </Button>
                  </Link>
                  {canCancel && (
                    <Button size="sm" variant="outline" onClick={() => cancel.mutate(jId)} disabled={cancel.isPending}>
                      Cancel
                    </Button>
                  )}
                  {canResume && (
                    <Button size="sm" variant="ghost" onClick={() => resume.mutate(jId)} disabled={resume.isPending}>
                      Resume
                    </Button>
                  )}
                  {jr.outputVersionId ? (
                    <Link to={`/models/${String(jr.baseModelId ?? '')}`}>
                      <Button size="sm" variant="ghost">
                        View model <span aria-hidden="true">·</span> lineage
                      </Button>
                    </Link>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Instrument note */}
      <div className="rounded bg-zinc-900 p-3 font-mono text-xs leading-relaxed text-zinc-100">
        <div>
          queryKey ['training-jobs', activeOrgId, filterState] · enabled !!activeOrgId · refetchInterval TRAINING_POLL_MS=
          {TRAINING_POLL_MS} when state ∈ queued/provisioning/initializing/running/checkpointing/finalizing/cancelling else false
        </div>
        <div className="mt-1 text-zinc-400">Jobs track through completion. Cancel or resume as needed.</div>
      </div>
    </div>
  )
}
