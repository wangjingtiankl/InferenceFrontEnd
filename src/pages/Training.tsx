import { useState } from 'react'
import { Link } from 'react-router-dom'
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
  return String(v ?? '').slice(0, 8)
}
function safeDate(v: unknown): string {
  if (v == null || v === '') return '—'
  try {
    const d = new Date(String(v))
    return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString()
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

export function Training() {
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const [baseModelId, setBaseModelId] = useState('')
  const [baseVersionId, setBaseVersionId] = useState('')
  const [datasetId, setDatasetId] = useState('')
  const [method, setMethod] = useState<TrainingJob['method']>('lora')
  const [gpuType, setGpuType] = useState('A100-80G')
  const [gpuCount, setGpuCount] = useState(1)
  const [filterState, setFilterState] = useState<string>('')
  const [err, setErr] = useState<string | null>(null)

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

  const submit = useMutation({
    mutationFn: () =>
      apiFetch<{ job: TrainingJob }>('/training/jobs', {
        method: 'POST',
        body: JSON.stringify({ orgId: activeOrgId, baseModelId, baseVersionId, datasetId, method, gpuType, gpuCount }),
      }),
    onSuccess: () => {
      setErr(null)
      void qc.invalidateQueries({ queryKey: ['training-jobs', activeOrgId] })
    },
    onError: (e) => {
      if (e instanceof ApiError) setErr(`${e.code}: ${e.message}`)
      else if (e instanceof Error) setErr(e.message)
      else setErr('Submit failed')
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
      if (e instanceof ApiError) setErr(`${e.code}: ${e.message} — OOM is non-recoverable, resumeCount may be exceeded`)
      else if (e instanceof Error) setErr(e.message)
      else setErr('Resume failed')
    },
  })

  const isQuotaError = (() => {
    if (!err) return false
    // prefer typed code when ApiError was used; fallback to string includes for wrapped messages
    if (err.includes('QUOTA_EXCEEDED') || err.includes('NO_CAPACITY') || err.includes('code: QUOTA') || err.includes('code: NO_CAPACITY')) return true
    return false
  })()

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
            <p className="mt-1 font-mono text-xs text-[oklch(0.50_0.02_55)]">Select an org to list and submit training jobs — every request is scoped by ?orgId=</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const jobs = extractJobs(list.data as unknown)
  const count = jobs.length
  const datasetOptions = extractDatasets(datasets.data as unknown)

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
            {ALL_STATES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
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
          <CardDescription>
            <span className="font-mono text-xs">POST /training/jobs {'{'}orgId, baseModelId, baseVersionId, datasetId, method, gpuType, gpuCount{'}'}</span>
            <span className="mx-1">→</span>
            <span className="font-mono text-xs">queued → provisioning → initializing → running → finalizing → completed</span>
            <span className="mx-1">·</span>outputVersionId links to derived version · concurrency gated by entitlements + queue-policy (FIFO)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="baseModelId">baseModelId</Label>
              <div className="flex gap-2">
                <Input
                  id="baseModelId"
                  value={baseModelId}
                  onChange={(e) => { setBaseModelId(e.target.value); setBaseVersionId(''); }}
                  placeholder="model id"
                  className="flex-1 font-mono text-xs"
                />
                <Select
                  value={baseModelId}
                  onChange={(e) => { setBaseModelId(e.target.value); setBaseVersionId(''); }}
                  className="w-36 shrink-0 font-mono text-xs"
                  aria-label="Pick base model"
                >
                  <option value="">{(() => { const v = modelsQ.data as unknown; const m = extractModels(v); return m.length ? '— select —' : modelsQ.isLoading ? 'Loading…' : '— no models —'; })()}</option>
                  {(extractModels(modelsQ.data as unknown) ?? []).map((m) => (
                    <option key={String((m as unknown as Record<string, unknown>).id ?? (m as unknown as Record<string, unknown>).name ?? '')} value={String((m as unknown as Record<string, unknown>).id ?? '')}>{String((m as unknown as Record<string, unknown>).name ?? String((m as unknown as Record<string, unknown>).id ?? '—'))} · {safeSlice((m as unknown as Record<string, unknown>).id)}</option>
                  ))}
                </Select>
              </div>
              <span className="block font-mono text-xs leading-none text-[oklch(0.50_0.02_55)]">pick from org cache or paste ULID · auto-clears version on change</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="baseVersionId">baseVersionId</Label>
              <div className="flex gap-2">
                <Input
                  id="baseVersionId"
                  value={baseVersionId}
                  onChange={(e) => setBaseVersionId(e.target.value)}
                  placeholder="version id"
                  className="flex-1 font-mono text-xs"
                  disabled={!baseModelId}
                />
                <Select
                  value={baseVersionId}
                  onChange={(e) => setBaseVersionId(e.target.value)}
                  className="w-36 shrink-0 font-mono text-xs"
                  disabled={!baseModelId}
                  aria-label="Pick base version"
                >
                  <option value="">{!baseModelId ? '— pick model first —' : versionsQ.isLoading ? 'Loading…' : extractVersions(versionsQ.data as unknown).filter(v=>(v as unknown as Record<string, unknown>).lifecycleState==='available').length ? '— available —' : 'No available'}</option>
                  {extractVersions(versionsQ.data as unknown).filter(v=>(v as unknown as Record<string, unknown>).lifecycleState==='available').map((v) => (
                    <option key={String((v as unknown as Record<string, unknown>).id ?? '')} value={String((v as unknown as Record<string, unknown>).id ?? '')}>{safeSlice((v as unknown as Record<string, unknown>).id)} · {String((v as unknown as Record<string, unknown>).lifecycleState ?? '—')}</option>
                  ))}
                </Select>
              </div>
              <span className="block font-mono text-xs leading-none text-[oklch(0.50_0.02_55)]">filtered to available on selected model</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="datasetId">datasetId</Label>
              <div className="flex gap-2">
                <Input
                  id="datasetId"
                  value={datasetId}
                  onChange={(e) => setDatasetId(e.target.value)}
                  placeholder="from Datasets"
                  className="flex-1 font-mono text-xs"
                />
                <Select
                  value={datasetId}
                  onChange={(e) => setDatasetId(e.target.value)}
                  className="w-36 shrink-0"
                  aria-label="Pick dataset"
                >
                  <option value="">— pick —</option>
                  {datasetOptions.map((d) => (
                    <option key={String((d as unknown as Record<string, unknown>).id ?? (d as unknown as Record<string, unknown>).name ?? '')} value={String((d as unknown as Record<string, unknown>).id ?? '')}>
                      {String((d as unknown as Record<string, unknown>).name ?? String((d as unknown as Record<string, unknown>).id ?? '—'))}
                    </option>
                  ))}
                </Select>
              </div>
              <span className="block font-mono text-xs leading-none text-[oklch(0.50_0.02_55)]">mono · Input+Select from datasets query</span>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="method">method</Label>
              <Select id="method" value={method} onChange={(e) => setMethod(e.target.value as TrainingJob['method'])}>
                <option value="sft">sft</option>
                <option value="dpo">dpo</option>
                <option value="lora">lora</option>
                <option value="qlora">qlora</option>
                <option value="full_ft">full_ft</option>
                <option value="ppo">ppo</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gpuType">gpuType</Label>
              <Input id="gpuType" value={gpuType} onChange={(e) => setGpuType(e.target.value)} placeholder="A100-80G" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gpuCount">gpuCount</Label>
              <Input id="gpuCount" type="number" min={1} value={gpuCount} onChange={(e) => setGpuCount(Number(e.target.value) || 1)} />
            </div>
            <div className="flex items-end">
              <Button
                onClick={() => submit.mutate()}
                disabled={submit.isPending || !baseModelId || !baseVersionId || !datasetId}
                className="w-full"
              >
                {submit.isPending ? 'Submitting…' : 'Submit'}
              </Button>
            </div>
          </div>

          {err && (
            <div className={`rounded p-3 text-sm ${isQuotaError ? 'border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] text-[oklch(0.42_0.015_55)]' : 'border border-red-200 bg-red-50 text-red-700'}`}>
              <span className="font-mono text-xs break-all">{err}</span>
              {isQuotaError && (
                <div className="mt-1.5 rounded border border-dashed border-[oklch(0.88_0.01_75)] bg-white px-2.5 py-2 font-mono text-xs text-[oklch(0.50_0.02_55)]">
                  QUOTA_EXCEEDED / NO_CAPACITY — choose other <code>gpuType</code> or retry · gated by queue-policy FIFO + entitlements
                </div>
              )}
            </div>
          )}
          {!err && (
            <div className="rounded border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] px-3 py-2 font-mono text-xs leading-relaxed text-[oklch(0.50_0.02_55)]">
              <code>QUOTA_EXCEEDED/NO_CAPACITY</code> → choose other <code>gpuType</code> or retry · Poll{' '}
              <code>GET /training/jobs/:id?orgId=</code> every 5s · <code>completed</code> has <code>outputVersionId</code> (fine_tune lineage)
            </div>
          )}
        </CardContent>
      </Card>

      {/* List */}
      {list.isLoading ? (
        <div className="py-6 text-center text-sm text-zinc-500">Loading…</div>
      ) : list.isError ? (
        <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {list.error instanceof Error ? list.error.message : 'Failed to load jobs'}
        </div>
      ) : jobs.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-zinc-500">
            <div className="mx-auto max-w-[60ch]">
              <p className="font-serif text-sm font-bold text-[oklch(0.21_0.015_55)]">No jobs</p>
              <p className="mt-1 font-mono text-xs leading-relaxed text-[oklch(0.50_0.02_55)]">
                Submit one above — needs a dataset + available version · poll <code>GET /training/jobs?orgId=&amp;state=</code> every{' '}
                {TRAINING_POLL_MS / 1000}s while queued / provisioning / initializing / running / checkpointing / finalizing / cancelling
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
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
                      className="shrink-0 truncate font-mono text-xs font-medium text-[oklch(0.21_0.015_55)] underline decoration-zinc-300 underline-offset-2 hover:decoration-zinc-600"
                    >
                      {jId}
                    </Link>
                    <Badge variant="outline" className="font-mono text-xs">
                      {jMethod}
                    </Badge>
                    <Badge variant={stateBadge(jState) as never}>{jState}</Badge>
                    <span className="font-mono text-xs text-zinc-500">
                      {String(jr.gpuType ?? '—')}×{String(jr.gpuCount ?? '—')}
                    </span>
                  </div>
                  <div className="truncate font-mono text-xs text-zinc-600">
                    base <span className="font-mono">{safeSlice(jr.baseModelId) || '—'}</span> /{' '}
                    <span className="font-mono">{safeSlice(jr.baseVersionId) || '—'}</span> · dataset{' '}
                    <span className="font-mono">{safeSlice(jr.datasetId) || '—'}</span>{' '}
                    {jr.outputVersionId ? (
                      <>
                        → output <span className="font-mono">{safeSlice(jr.outputVersionId)}</span>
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
                        View output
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
        <div>queryKey ['training-jobs', activeOrgId, filterState] · enabled !!activeOrgId · refetchInterval TRAINING_POLL_MS={TRAINING_POLL_MS} when state ∈ queued/provisioning/initializing/running/checkpointing/finalizing/cancelling else false</div>
        <div className="mt-1 text-zinc-400">10-state via stateBadge · cancel → cancelling → cancelled · failed → resume → initializing (OOM non-recoverable)</div>
      </div>
    </div>
  )
}
