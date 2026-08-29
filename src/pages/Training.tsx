import { useState, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { shortId } from '@/lib/unwrap'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { ListRow, ListSkeleton, ListEmpty, ListError } from '@/components/ui/list-row'
import { motionSafeScrollBehavior } from '@/lib/motion'
import type { TrainingJob, Dataset, Model, ModelVersion } from '@/types/api'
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
  // Peeled transport: raw is already peeled (no nested data wrapper). Handle single-level keys only.
  if (Array.isArray(raw) && raw.length && typeof raw[0] === 'object') candidates.push(...raw)
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const r = raw as Record<string, unknown>
    for (const k of ['gpuTypes', 'types', 'gpus', 'catalog']) {
      if (Array.isArray(r[k])) candidates.push(...(r[k] as unknown[]))
    }
    // also handle generic peeled data array left as r.data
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
      apiFetch<{ jobs: TrainingJob[] }>('/training/jobs', {
        orgId: activeOrgId ?? undefined,
        params: filterState ? { state: filterState } : undefined,
      } as never).then((r) => (Array.isArray(r) ? (r as unknown as TrainingJob[]) : (r.jobs ?? []))),
    enabled: !!activeOrgId,
    refetchInterval: (q) => {
      const jobs = (q.state.data as unknown as TrainingJob[] | undefined) ?? []
      const hasActive = jobs.some((j) => !!ACTIVE_TRAINING_STATES[String((j as unknown as Record<string, unknown>).state ?? '')])
      return hasActive ? TRAINING_POLL_MS : false
    },
  })

  const datasets = useQuery({
    queryKey: ['datasets', activeOrgId],
    queryFn: () =>
      apiFetch<{ datasets: Dataset[] }>('/datasets', { orgId: activeOrgId ?? undefined }).then((r) =>
        Array.isArray(r) ? (r as unknown as Dataset[]) : (r.datasets ?? []),
      ),
    enabled: !!activeOrgId,
  })

  const modelsQ = useQuery({
    queryKey: ['models', activeOrgId],
    queryFn: () =>
      apiFetch<{ models: Model[] }>('/models', { orgId: activeOrgId ?? undefined }).then((r) =>
        Array.isArray(r) ? (r as unknown as Model[]) : (r.models ?? []),
      ),
    enabled: !!activeOrgId,
  })

  const versionsQ = useQuery({
    queryKey: ['model-versions', baseModelId, activeOrgId],
    queryFn: () =>
      apiFetch<{ versions: ModelVersion[] }>(`/models/${baseModelId}/versions`, {
        orgId: activeOrgId ?? undefined,
      }).then((r) => (Array.isArray(r) ? (r as unknown as ModelVersion[]) : (r.versions ?? []))),
    enabled: !!activeOrgId && !!baseModelId,
  })

  const gpuCatalog = useQuery({
    queryKey: ['gpu-catalog', activeOrgId],
    queryFn: async () => {
      try {
        const r = await apiFetch<{ gpus: unknown[]; gpuTypes?: unknown[]; catalog?: unknown[]; data?: unknown[] } & Record<string, unknown>>(
          '/gpu/catalog',
          { orgId: activeOrgId ?? undefined } as never,
        )
        if (Array.isArray(r)) return r as unknown
        const rec = r as Record<string, unknown>
        if (Array.isArray(rec.gpus)) return rec.gpus as unknown
        if (Array.isArray(rec.gpuTypes)) return rec.gpuTypes as unknown
        if (Array.isArray(rec.catalog)) return rec.catalog as unknown
        if (Array.isArray(rec.data)) return rec.data as unknown
        return r as unknown
      } catch {
        try {
          const r2 = await apiFetch<unknown>('/gpu/types', { orgId: activeOrgId ?? undefined } as never)
          if (Array.isArray(r2)) return r2 as unknown
          const rec2 = r2 as Record<string, unknown>
          if (Array.isArray(rec2.gpus)) return rec2.gpus as unknown
          if (Array.isArray(rec2.types)) return rec2.types as unknown
          if (Array.isArray(rec2.gpuTypes)) return rec2.gpuTypes as unknown
          return r2 as unknown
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
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-ink text-balance">
            训练 Training
          </h1>
          <Badge variant="outline" className="shrink-0 font-mono text-xs">
            0 jobs
          </Badge>
        </div>
        <Card className="border-dashed border-line-strong bg-surface-sunken shadow-none">
          <CardContent className="p-8 text-center">
            <p className="font-serif text-sm font-medium text-ink">No organization selected</p>
            <p className="mt-1 font-mono text-xs text-ink-muted">
              Select an org to list and submit training jobs — every request is scoped by <span className="font-mono">?orgId=</span> — every request carries orgId as query param.
            </p>
          </CardContent>
        </Card>
      </div>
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-ink text-balance">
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
                  return <option key={id || name} value={id} label={`${name} · ${shortId(id)}`} />
                })}
              </datalist>
              <span className="block font-mono text-xs leading-none text-ink-muted">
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
                  return <option key={id} value={id} label={`${shortId(id)} · available`} />
                })}
              </datalist>
              <span className="block font-mono text-xs leading-none text-ink-muted">Available versions only</span>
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
              <span className="block font-mono text-xs leading-none text-ink-muted">Paste ULID or pick from Datasets</span>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="method">method</Label>
              <Select id="method" value={method} onChange={(e) => setMethod(e.target.value as TrainingJob['method'])} aria-label="Training method">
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
                <summary className="cursor-pointer font-mono text-xs text-ink-muted underline decoration-dotted underline-offset-2">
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
              <Button onClick={() => submit.mutate()} loading={submit.isPending} disabled={!canSubmit} className="w-full">
                Submit
              </Button>
            </div>
          </div>

          {err && (
            <div
              className={`rounded-row p-3 text-sm ${isQuotaError ? 'border border-dashed border-line-strong bg-surface-sunken text-ink' : 'border border-destructive bg-surface text-ink'}`}
            >
              <span className="font-mono text-xs">{err}</span>
              {isQuotaError && (
                <div className="mt-1.5 rounded-row border border-dashed border-line bg-surface px-2.5 py-2 font-mono text-xs text-ink-muted">
                  QUOTA_EXCEEDED / NO_CAPACITY — choose other <code>gpuType</code> or retry <span aria-hidden="true">·</span> gated by queue-policy FIFO + entitlements
                </div>
              )}
            </div>
          )}
          {!err && (
            <div className="rounded-row border border-dashed border-line-strong bg-surface-sunken px-3 py-2 text-xs leading-relaxed text-ink-muted">
              Job status updates automatically. Output version is created when training completes.
            </div>
          )}
        </CardContent>
      </Card>

      {list.isLoading ? (
        <ListSkeleton count={3} />
      ) : list.isError ? (
        <ListError message={list.error instanceof Error ? list.error.message : 'Failed to load jobs'} onRetry={() => list.refetch()} />
      ) : jobs.length === 0 ? (
        filterState ? (
          <ListEmpty
            variant="filtered"
            illustration="search"
            title="无匹配任务 · No matching jobs"
            description={`状态 “${filterState}” 下暂无任务。切换筛选或清除后查看全部。`}
            onClearFilters={() => setFilterState('')}
            clearLabel="清除筛选 · Clear filter"
          />
        ) : (
          <ListEmpty
            variant="empty"
            illustration="training"
            title="暂无训练任务 · No jobs yet"
            description="选择已校验的 baseVersion + 数据集，提交首个训练任务。队列为 FIFO，完成时将产出新版本。"
            action={
              <Button
                type="button"
                variant="default"
                className="min-h-11 rounded-control px-5 text-sm font-medium"
                onClick={() => document.getElementById('baseModelId')?.focus()}
              >
                去提交任务 · Submit first job
              </Button>
            }
          />
        )
      ) : (
        <div className="space-y-2 motion-list" aria-live="polite">
          {jobs.map((j, idx) => {
            const jr = j as unknown as Record<string, unknown>
            const jId = String(jr.id ?? `job-${idx}`)
            const jState = String(jr.state ?? 'unknown')
            const jMethod = String(jr.method ?? '—')
            const title = METHOD_TITLES[jMethod] ?? jMethod
            const canCancel = ['queued', 'provisioning', 'initializing', 'running', 'checkpointing'].includes(jState)
            const canResume = jState === 'failed'
            return (
              <ListRow
                key={jId}
                id={jId}
                title={title}
                badgeLabel={jState}
                primarySpec={`${jMethod} · ${String(jr.gpuType ?? '—')}×${String(jr.gpuCount ?? '—')}`}
                createdAt={jr.createdAt}
                href={`/training/${jId}`}
                ariaLabel={`${title} ${jState} ${jMethod} ${String(jr.gpuType ?? '')}×${String(jr.gpuCount ?? '')}`}
                expandContent={
                  <div className="space-y-1 font-mono text-xs">
                    <div className="flex flex-wrap items-center gap-1">
                      <span>base</span> <CopyableId id={jr.baseModelId} /> <span>/</span> <CopyableId id={jr.baseVersionId} /> <span aria-hidden="true">·</span> <span>dataset</span> <CopyableId id={jr.datasetId} />
                      {jr.outputVersionId ? (
                        <>
                          <span aria-hidden="true">→</span> <span>output</span> <CopyableId id={jr.outputVersionId} />
                        </>
                      ) : null}
                    </div>
                    {jr.error ? <div className="text-destructive">{String(jr.error)}</div> : null}
                  </div>
                }
                action={
                  <div className="flex items-center gap-1">
                    <Link to={`/training/${jId}`}>
                      <Button size="sm" variant="outline">
                        Detail
                      </Button>
                    </Link>
                    {canCancel && (
                      <Button size="sm" variant="outline" loading={cancel.isPending && confirmCancelId === jId} onClick={() => setConfirmCancelId(jId)}>
                        Cancel
                      </Button>
                    )}
                    {canResume && (
                      <Button size="sm" variant="ghost" loading={resume.isPending} onClick={() => resume.mutate(jId)}>
                        Resume
                      </Button>
                    )}
                  </div>
                }
              />
            )
          })}
        </div>
      )}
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
    </div>
  )
}
