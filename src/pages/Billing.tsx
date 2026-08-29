import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { toDateInput } from '@/lib/utils'

function getBillingRollup(data: unknown): { records?: number; tokens?: number; cost?: number } | null {
  if (!data || typeof data !== 'object') return null
  const obj = data as Record<string, unknown>
  const unwrap = (v: unknown): Record<string, unknown> | null => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null
    const r = v as Record<string, unknown>
    if ('data' in r && r.data && typeof r.data === 'object' && !Array.isArray(r.data)) return r.data as Record<string, unknown>
    if ('usage' in r && Array.isArray(r.usage)) return r as Record<string, unknown>
    if ('items' in r && Array.isArray(r.items)) return r as Record<string, unknown>
    if ('result' in r && r.result && typeof r.result === 'object' && !Array.isArray(r.result)) return r.result as Record<string, unknown>
    return null
  }
  const target = unwrap(obj) ?? obj
  let records: number | undefined
  if (Array.isArray((target as Record<string, unknown>).usage)) records = ((target as Record<string, unknown>).usage as unknown[]).length
  else if (Array.isArray((target as Record<string, unknown>).items)) records = ((target as Record<string, unknown>).items as unknown[]).length
  else if (Array.isArray((target as Record<string, unknown>).__array)) records = ((target as Record<string, unknown>).__array as unknown[]).length
  else if (Array.isArray((target as Record<string, unknown>).data)) records = ((target as Record<string, unknown>).data as unknown[]).length
  else if (typeof (target as Record<string, unknown>).count === 'number') records = (target as Record<string, unknown>).count as number
  let tokens: number | undefined
  if (typeof (target as Record<string, unknown>).totalTokens === 'number') tokens = (target as Record<string, unknown>).totalTokens as number
  else if (typeof (target as Record<string, unknown>).tokens === 'number') tokens = (target as Record<string, unknown>).tokens as number
  let cost: number | undefined
  if (typeof (target as Record<string, unknown>).totalCostCny === 'number') cost = (target as Record<string, unknown>).totalCostCny as number
  else if (typeof (target as Record<string, unknown>).totalCost === 'number') cost = (target as Record<string, unknown>).totalCost as number
  else if (typeof (target as Record<string, unknown>).cost === 'number') cost = (target as Record<string, unknown>).cost as number
  else if (typeof (target as Record<string, unknown>).totalCostCNY === 'number') cost = (target as Record<string, unknown>).totalCostCNY as number
  if (records == null && tokens == null && cost == null) return null
  return { records, tokens, cost }
}

function formatSummary(data: unknown): string | null {
  const rollup = getBillingRollup(data)
  if (rollup) {
    const parts: string[] = []
    if (rollup.cost != null) parts.push(`¥${rollup.cost.toFixed(2)}`)
    if (rollup.tokens != null) parts.push(`${rollup.tokens.toLocaleString()} tokens`)
    if (rollup.records != null) parts.push(`${rollup.records} records`)
    return parts.join(' · ')
  }
  if (!data || typeof data !== 'object') return null
  const obj = data as Record<string, unknown>
  if (Array.isArray(obj.usage)) return `records: ${obj.usage.length}`
  if (Array.isArray(obj.items)) return `items: ${obj.items.length}`
  if (Array.isArray(obj.data)) return `entries: ${(obj.data as unknown[]).length}`
  const keys = Object.keys(obj)
  if (keys.length === 0) return 'empty object'
  return keys.slice(0, 4).join(', ')
}

function gpuLabel(g: unknown): string {
  const r = g as Record<string, unknown>
  const v = (r.id ?? r.type ?? r.gpuType ?? r.name) as unknown
  return v != null ? String(v) : ''
}

function JsonActions({ data }: { data: unknown }) {
  const [showRaw, setShowRaw] = useState(false)
  const jsonStr = useMemo(() => {
    try {
      return JSON.stringify(data, null, 2)
    } catch {
      return String(data)
    }
  }, [data])

  let displayStr = jsonStr
  let truncatedInfo: string | null = null

  // array length >50 check
  let arrLen: number | null = null
  let remaining = 0
  if (Array.isArray(data) && data.length > 50) {
    arrLen = data.length
    remaining = data.length - 50
  } else if (data && typeof data === 'object' && !Array.isArray(data)) {
    const obj = data as Record<string, unknown>
    const arr = (obj.usage ?? obj.items ?? obj.data) as unknown
    if (Array.isArray(arr) && (arr as unknown[]).length > 50) {
      arrLen = (arr as unknown[]).length
      remaining = (arr as unknown[]).length - 50
    }
  }
  if (arrLen != null && jsonStr.length <= 8000) {
    // truncate by array slice for display
    try {
      if (Array.isArray(data)) {
        displayStr = JSON.stringify((data as unknown[]).slice(0, 50), null, 2) + `\n… + ${remaining} more`
      } else {
        const obj = data as Record<string, unknown>
        const cloned: Record<string, unknown> = { ...obj }
        if (Array.isArray(obj.usage)) cloned.usage = (obj.usage as unknown[]).slice(0, 50)
        if (Array.isArray(obj.items)) cloned.items = (obj.items as unknown[]).slice(0, 50)
        if (Array.isArray(obj.data)) cloned.data = (obj.data as unknown[]).slice(0, 50)
        displayStr = JSON.stringify(cloned, null, 2) + `\n… + ${remaining} more`
      }
      truncatedInfo = ` truncated`
    } catch {
      // fallback to string truncation
    }
  } else if (jsonStr.length > 8000) {
    const remainingChars = jsonStr.length - 8000
    displayStr = jsonStr.slice(0, 8000) + `\n… + ${remainingChars} more characters`
    truncatedInfo = ` truncated`
  }

  void truncatedInfo

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonStr)
    } catch {
      // ignore
    }
  }

  return (
    <div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={handleCopy}>
          Copy JSON
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setShowRaw((v) => !v)} aria-expanded={showRaw}>
          {showRaw ? 'Hide raw' : 'View raw'}
        </Button>
      </div>
      {showRaw ? (
        <pre
          className="mt-2 max-h-64 overflow-auto rounded bg-zinc-900 p-3 font-mono text-xs leading-relaxed text-zinc-100 break-all"
          style={{ overflowWrap: 'anywhere' }}
        >
          {displayStr}
        </pre>
      ) : null}
    </div>
  )
}

function UsageBlock({
  query,
  emptyLabel,
}: {
  query: { data: unknown; isLoading: boolean; isFetching?: boolean; isError: boolean; error: unknown; refetch?: () => void }
  emptyLabel: string
}) {
  const isLoading = query.isLoading || !!query.isFetching
  if (isLoading) {
    return (
      <div className="space-y-2" aria-busy="true">
        <div className="h-10 rounded-xl bg-[oklch(0.98_0.012_75)] motion-safe:animate-pulse" />
        <div className="h-20 rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] motion-safe:animate-pulse" />
      </div>
    )
  }
  if (query.isError) {
    const msg = query.error instanceof Error ? query.error.message : 'Failed to load'
    return (
      <div className="space-y-2">
        <div className="rounded bg-red-50 border border-red-200 p-3 text-sm text-red-700" role="alert">
          {msg}
        </div>
        {query.refetch ? (
          <Button variant="outline" size="sm" onClick={() => query.refetch?.()}>
            Retry
          </Button>
        ) : null}
      </div>
    )
  }
  if (query.data !== undefined && query.data !== null) {
    const isEmptyArray = Array.isArray(query.data) && query.data.length === 0
    const isEmptyObj =
      typeof query.data === 'object' &&
      !Array.isArray(query.data) &&
      Object.keys(query.data as object).length === 0
    const nested = query.data as Record<string, unknown>
    const nestedEmpty =
      nested &&
      typeof nested === 'object' &&
      ((Array.isArray(nested.usage) && (nested.usage as unknown[]).length === 0) ||
        (Array.isArray(nested.items) && (nested.items as unknown[]).length === 0) ||
        (Array.isArray(nested.data) && (nested.data as unknown[]).length === 0))

    if (isEmptyArray || isEmptyObj || nestedEmpty) {
      return (
        <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-6 text-center text-sm text-[oklch(0.50_0.02_55)]">
          {emptyLabel}
        </div>
      )
    }
    const rollup = getBillingRollup(query.data)
    const summary = formatSummary(query.data)
    return (
      <div className="space-y-2">
        {rollup ? (
          <div className="flex flex-wrap items-baseline gap-3 rounded-xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-3 py-2">
            {rollup.cost != null ? (
              <span className="text-sm font-mono font-semibold text-[oklch(0.21_0.015_55)]">¥{rollup.cost.toFixed(2)}</span>
            ) : null}
            {rollup.tokens != null ? (
              <span className="text-xs font-mono text-[oklch(0.50_0.02_55)]">{rollup.tokens.toLocaleString()} tokens</span>
            ) : null}
            {rollup.records != null ? (
              <span className="text-xs font-mono text-[oklch(0.50_0.02_55)]">{rollup.records} records</span>
            ) : null}
            {rollup.cost == null && rollup.tokens == null && summary ? (
              <span className="text-xs font-mono text-[oklch(0.50_0.02_55)]">{summary}</span>
            ) : null}
            <span className="ml-auto text-[10px] font-mono tracking-[0.02em] text-[oklch(0.50_0.02_55)]">in range</span>
          </div>
        ) : summary ? (
          <div className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-3 py-2 font-mono text-xs text-[oklch(0.50_0.02_55)]">
            {summary} <span aria-hidden="true">·</span> in range
          </div>
        ) : null}
        <JsonActions data={query.data} />
      </div>
    )
  }
  return (
    <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-6 text-center text-sm text-[oklch(0.50_0.02_55)]">
      {emptyLabel}
    </div>
  )
}

export function Billing() {
  const { activeOrgId } = useOrg()
  const weekAgoIso = toDateInput(new Date(Date.now() - 7 * 864e5).toISOString())
  const todayIso = toDateInput(new Date().toISOString())
  const [from, setFrom] = useState(() => weekAgoIso)
  const [to, setTo] = useState(() => todayIso)
  const [range, setRange] = useState(() => ({ from: weekAgoIso, to: todayIso }))
  const [dateError, setDateError] = useState<string | null>(null)
  const [lastFetchedAt, setLastFetchedAt] = useState<Date | null>(null)

  const inference = useQuery({
    queryKey: ['billing-inference', activeOrgId, range.from, range.to],
    queryFn: () => {
      const startDate = new Date(range.from + 'T00:00:00Z').toISOString()
      const endDate = new Date(range.to + 'T23:59:59.999Z').toISOString()
      return apiFetch<unknown>('/billing/inference/usage', {
        orgId: activeOrgId ?? undefined,
        params: { startDate, endDate },
      })
    },
    enabled: !!activeOrgId,
  })

  const training = useQuery({
    queryKey: ['billing-training', activeOrgId, range.from, range.to],
    queryFn: () => {
      const startDate = new Date(range.from + 'T00:00:00Z').toISOString()
      const endDate = new Date(range.to + 'T23:59:59.999Z').toISOString()
      return apiFetch<unknown>('/billing/training/usage', {
        orgId: activeOrgId ?? undefined,
        params: { startDate, endDate },
      })
    },
    enabled: !!activeOrgId,
  })

  const storage = useQuery({
    queryKey: ['billing-storage', activeOrgId, range.from, range.to],
    queryFn: () => {
      const startDate = new Date(range.from + 'T00:00:00Z').toISOString()
      const endDate = new Date(range.to + 'T23:59:59.999Z').toISOString()
      return apiFetch<unknown>('/billing/storage/usage', {
        orgId: activeOrgId ?? undefined,
        params: { startDate, endDate },
      })
    },
    enabled: !!activeOrgId,
  })

  const isFetching = !!inference.isFetching || !!training.isFetching || !!storage.isFetching

  const inferenceRollup = getBillingRollup(inference.data)
  const trainingRollup = getBillingRollup(training.data)
  const storageRollup = getBillingRollup(storage.data)
  const totalCost = (inferenceRollup?.cost ?? 0) + (trainingRollup?.cost ?? 0) + (storageRollup?.cost ?? 0)
  const totalTokens =
    (inferenceRollup?.tokens ?? 0) + (trainingRollup?.tokens ?? 0) + (storageRollup?.tokens ?? 0)
  const hasAnyData = inference.data != null || training.data != null || storage.data != null
  const rollupReady = !inference.isLoading && !training.isLoading && !storage.isLoading

  const handleFetch = () => {
    if (new Date(from) > new Date(to)) {
      setDateError('From date must be before To date')
      return
    }
    setDateError(null)
    setRange({ from, to })
    setLastFetchedAt(new Date())
  }

  const handlePreset = (days: number) => {
    const t = toDateInput(new Date().toISOString())
    const f = toDateInput(new Date(Date.now() - days * 864e5).toISOString())
    setFrom(f)
    setTo(t)
    if (new Date(f) > new Date(t)) {
      setDateError('From date must be before To date')
      return
    }
    setDateError(null)
    setRange({ from: f, to: t })
    setLastFetchedAt(new Date())
  }

  const handleCopyTotal = async () => {
    const text = `¥${totalCost.toFixed(2)} CNY · ${range.from} – ${range.to}`
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // ignore
    }
  }

  if (!activeOrgId)
    return (
      <div className="space-y-6">
        <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-[1.1] tracking-[-0.02em] text-balance text-[oklch(0.21_0.015_55)]">
          账单 Billing
        </h1>
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-sm text-[oklch(0.50_0.02_55)]">Select an organization to view billing.</p>
            <div className="mt-4 flex justify-center">
              <Link
                to="/dashboard"
                className="inline-flex items-center justify-center rounded-xl border border-[oklch(0.92_0.01_75)] bg-white px-3 h-8 text-xs font-medium text-[oklch(0.21_0.015_55)] hover:bg-[oklch(0.98_0.012_75)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)]"
              >
                Go to dashboard
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    )

  return (
    <div className="space-y-6">
      {/* Header: serif Display + range controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-[1.1] tracking-[-0.02em] text-balance text-[oklch(0.21_0.015_55)]">
          账单 Billing
        </h1>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleFetch()
          }}
          className="flex flex-wrap items-end gap-3 min-w-0"
        >
          <fieldset className="flex flex-wrap items-end gap-3 min-w-0 border-0 p-0 m-0">
            <legend className="sr-only">Date range</legend>
            <div className="space-y-1 min-w-0 flex-1">
              <Label htmlFor="billing-from" className="text-xs font-medium tracking-[0.02em]">
                From date
              </Label>
              <Input
                id="billing-from"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="w-full max-w-[10rem] min-w-[10rem] flex-1 font-mono text-xs"
                aria-invalid={!!dateError}
              />
            </div>
            <div className="space-y-1 min-w-0 flex-1">
              <Label htmlFor="billing-to" className="text-xs font-medium tracking-[0.02em]">
                To date
              </Label>
              <Input
                id="billing-to"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="w-full max-w-[10rem] min-w-[10rem] flex-1 font-mono text-xs"
                aria-invalid={!!dateError}
              />
            </div>
            <div className="flex flex-wrap gap-1.5 items-center pb-[2px]">
              <Button type="button" variant="outline" size="sm" onClick={() => handlePreset(7)}>
                Last 7 days
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => handlePreset(30)}>
                Last 30 days
              </Button>
            </div>
            <Button type="submit" size="default" disabled={isFetching} aria-busy={isFetching}>
              {isFetching ? 'Fetching…' : 'Fetch'}
            </Button>
          </fieldset>
        </form>
      </div>
      {dateError ? (
        <div className="rounded bg-red-50 border border-red-200 p-3 text-sm text-red-700" role="alert">
          {dateError}
        </div>
      ) : null}
      {lastFetchedAt ? (
        <div className="font-mono text-[10px] text-[oklch(0.50_0.02_55)]">Updated <span aria-hidden="true">·</span> {lastFetchedAt.toLocaleString()}</div>
      ) : null}
      <p className="max-w-[65ch] text-sm leading-6 text-[oklch(0.50_0.02_55)] text-pretty">
        Review cost and consumption for the selected organization and date range. Totals are CNY (¥).
      </p>

      {/* Total strip */}
      <div className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)] p-4 flex flex-wrap gap-4 items-baseline">
        <div className="flex flex-col gap-1">
          <span className="text-xl font-mono font-semibold text-[oklch(0.21_0.015_55)]">¥{rollupReady && hasAnyData ? totalCost.toFixed(2) : '0.00'}</span>
          <span className="text-xs text-[oklch(0.50_0.02_55)]">
            CNY <span aria-hidden="true">·</span> {range.from} – {range.to}
            {!hasAnyData && rollupReady ? <span className="ml-2 text-[oklch(0.50_0.02_55)]">No usage yet</span> : null}
          </span>
        </div>
        <div className="flex flex-wrap items-baseline gap-2 text-xs font-mono text-[oklch(0.50_0.02_55)]">
          <span>Inference ¥{(inferenceRollup?.cost ?? 0).toFixed(2)}</span>
          <span aria-hidden="true">·</span>
          <span>Training ¥{(trainingRollup?.cost ?? 0).toFixed(2)}</span>
          <span aria-hidden="true">·</span>
          <span>Storage ¥{(storageRollup?.cost ?? 0).toFixed(2)}</span>
          {totalTokens > 0 ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{totalTokens.toLocaleString()} tokens</span>
            </>
          ) : null}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {lastFetchedAt ? (
            <span className="font-mono text-xs text-[oklch(0.50_0.02_55)]">Updated <span aria-hidden="true">·</span> {lastFetchedAt.toLocaleString()}</span>
          ) : null}
          <Button variant="outline" size="sm" onClick={handleCopyTotal}>
            Copy total
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Inference Usage</CardTitle>
            <CardDescription>¥ cost and tokens consumed by chat completions in this range.</CardDescription>
          </CardHeader>
          <CardContent>
            <UsageBlock
              query={{
                data: inference.data,
                isLoading: inference.isLoading,
                isFetching: inference.isFetching,
                isError: inference.isError,
                error: inference.error,
                refetch: inference.refetch,
              }}
              emptyLabel="No inference usage in range"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Training Usage</CardTitle>
            <CardDescription>Compute cost and usage for training jobs in this range.</CardDescription>
          </CardHeader>
          <CardContent>
            <UsageBlock
              query={{
                data: training.data,
                isLoading: training.isLoading,
                isFetching: training.isFetching,
                isError: training.isError,
                error: training.error,
                refetch: training.refetch,
              }}
              emptyLabel="No training usage in range"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Storage Usage</CardTitle>
            <CardDescription>Storage for model artifacts and datasets in this range.</CardDescription>
          </CardHeader>
          <CardContent>
            <UsageBlock
              query={{
                data: storage.data,
                isLoading: storage.isLoading,
                isFetching: storage.isFetching,
                isError: storage.isError,
                error: storage.error,
                refetch: storage.refetch,
              }}
              emptyLabel="No storage usage in range"
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Estimate</CardTitle>
          <CardDescription>Preview training cost — estimate, not a charge.</CardDescription>
        </CardHeader>
        <CardContent>
          <EstimateBox />
        </CardContent>
      </Card>
    </div>
  )
}

function EstimateBox() {
  const { activeOrgId } = useOrg()
  const [modelSizeB, setModelSizeB] = useState<number>(7)
  const [datasetRows, setDatasetRows] = useState<number>(10000)
  const [method, setMethod] = useState('lora')
  const [epochs, setEpochs] = useState<number>(3)
  const [gpuType, setGpuType] = useState('A100-80GB')
  const [gpuCount, setGpuCount] = useState<number>(1)
  const [result, setResult] = useState<unknown>(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [dateError, setDateError] = useState<string | null>(null)

  const catalogQuery = useQuery({
    queryKey: ['gpu-catalog', activeOrgId],
    queryFn: () => apiFetch<unknown>('/gpu/catalog', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const gpuOptions: string[] = useMemo(() => {
    const d = catalogQuery.data
    if (!d) return []
    let arr: unknown[] = []
    if (Array.isArray(d)) arr = d
    else if (d && typeof d === 'object') {
      const obj = d as Record<string, unknown>
      if (Array.isArray(obj.data)) arr = obj.data as unknown[]
      else if (Array.isArray(obj.gpus)) arr = obj.gpus as unknown[]
      else if (Array.isArray(obj.items)) arr = obj.items as unknown[]
      else if (Array.isArray(obj.catalog)) arr = obj.catalog as unknown[]
    }
    return arr
      .map((g) => gpuLabel(g))
      .filter((s) => s && s !== '—')
  }, [catalogQuery.data])

  const handleEstimate = async () => {
    if (!activeOrgId) return
    setErr(null)
    setDateError(null)
    setLoading(true)
    try {
      const r = await apiFetch<unknown>('/billing/training/estimate', {
        method: 'POST',
        orgId: activeOrgId ?? undefined,
        body: JSON.stringify({ modelSizeB, datasetRows, method, epochs, gpuType, gpuCount }),
      })
      setResult(r)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed')
    } finally {
      setLoading(false)
    }
  }

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void handleEstimate()
  }

  const rollup = getBillingRollup(result)
  const costText = rollup?.cost != null ? `¥${rollup.cost.toFixed(2)}` : null

  const handleNumber = (setter: (v: number) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.valueAsNumber
    if (Number.isFinite(v)) setter(v)
    else if (e.target.value === '') setter(0)
    else setter(0)
  }

  // active chip helpers
  const chipActive = (active: boolean) => (active ? 'bg-[oklch(0.98_0.012_75)] border-[oklch(0.58_0.14_35)] text-[oklch(0.21_0.015_55)]' : '')

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <fieldset className="rounded-xl border border-[oklch(0.92_0.01_75)] p-3 space-y-3">
        <legend className="px-1 text-xs font-semibold tracking-[0.02em] text-[oklch(0.42_0.015_55)] uppercase">Model</legend>
        <div className="space-y-1">
          <Label htmlFor="est-modelSizeB" className="text-xs font-medium tracking-[0.02em]">
            Model size (B)
          </Label>
          <Input
            id="est-modelSizeB"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={modelSizeB}
            onChange={handleNumber(setModelSizeB)}
            className="font-mono text-xs"
            aria-describedby="model-help"
            autoComplete="off"
          />
          <p id="model-help" className="text-[10px] text-[oklch(0.50_0.02_55)]">
            B = billions of parameters
          </p>
          <div className="flex gap-1.5">
            {[7, 13].map((v) => (
              <Button
                key={v}
                type="button"
                variant="outline"
                size="sm"
                className={chipActive(modelSizeB === v)}
                onClick={() => setModelSizeB(v)}
                aria-pressed={modelSizeB === v}
              >
                {v}B
              </Button>
            ))}
          </div>
        </div>
      </fieldset>

      <fieldset className="rounded-xl border border-[oklch(0.92_0.01_75)] p-3 space-y-3">
        <legend className="px-1 text-xs font-semibold tracking-[0.02em] text-[oklch(0.42_0.015_55)] uppercase">Data</legend>
        <div className="space-y-1">
          <Label htmlFor="est-datasetRows" className="text-xs font-medium tracking-[0.02em]">
            Dataset rows
          </Label>
          <Input
            id="est-datasetRows"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={datasetRows}
            onChange={handleNumber(setDatasetRows)}
            className="font-mono text-xs"
            aria-describedby="dataset-help"
          />
          <div className="flex gap-1.5">
            {[10000, 50000].map((v) => (
              <Button
                key={v}
                type="button"
                variant="outline"
                size="sm"
                className={chipActive(datasetRows === v)}
                onClick={() => setDatasetRows(v)}
                aria-pressed={datasetRows === v}
              >
                {v === 10000 ? '10k rows' : '50k rows'}
              </Button>
            ))}
          </div>
          <p id="dataset-help" className="sr-only">Number of dataset rows</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="est-method" className="text-xs font-medium tracking-[0.02em]">
              Fine-tune method
            </Label>
            <Select
              id="est-method"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="font-mono text-xs"
              aria-describedby="method-help"
            >
              <option value="lora">LoRA</option>
              <option value="full">Full</option>
            </Select>
            <p id="method-help" className="text-[10px] text-[oklch(0.50_0.02_55)]">
              LoRA ≈10% cost of full
            </p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="est-epochs" className="text-xs font-medium tracking-[0.02em]">
              Epochs
            </Label>
            <Input
              id="est-epochs"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={epochs}
              onChange={handleNumber(setEpochs)}
              className="font-mono text-xs"
            />
            <div className="flex gap-1.5">
              {[1, 3, 5].map((v) => (
                <Button
                  key={v}
                  type="button"
                  variant="outline"
                  size="sm"
                  className={chipActive(epochs === v)}
                  onClick={() => setEpochs(v)}
                  aria-pressed={epochs === v}
                >
                  {String(v)}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </fieldset>

      <fieldset className="rounded-xl border border-[oklch(0.92_0.01_75)] p-3 space-y-3">
        <legend className="px-1 text-xs font-semibold tracking-[0.02em] text-[oklch(0.42_0.015_55)] uppercase">Compute</legend>
        <div className="space-y-1">
          <Label htmlFor="est-gpuType" className="text-xs font-medium tracking-[0.02em]">
            GPU type
          </Label>
          {gpuOptions.length > 0 ? (
            <Select
              id="est-gpuType"
              value={gpuType}
              onChange={(e) => setGpuType(e.target.value)}
              className="font-mono text-xs"
              autoComplete="off"
              aria-describedby="gpu-help"
            >
              <option value="" disabled>
                Select GPU
              </option>
              {gpuOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
          ) : (
            <Input
              id="est-gpuType"
              value={gpuType}
              onChange={(e) => setGpuType(e.target.value)}
              placeholder="A100-80GB"
              className="font-mono text-xs"
              autoComplete="off"
              aria-describedby="gpu-help"
            />
          )}
          <p id="gpu-help" className="text-xs text-[oklch(0.50_0.02_55)]">
            Not sure? <Link to="/gpu" className="underline underline-offset-2 hover:text-[oklch(0.21_0.015_55)]">View catalog <span aria-hidden="true">→</span></Link>
          </p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="est-gpuCount" className="text-xs font-medium tracking-[0.02em]">
            GPU count
          </Label>
          <Input
            id="est-gpuCount"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={gpuCount}
            onChange={handleNumber(setGpuCount)}
            className="font-mono text-xs"
          />
          <div className="flex gap-1.5">
            {[1, 2, 4].map((v) => (
              <Button
                key={v}
                type="button"
                variant="outline"
                size="sm"
                className={chipActive(gpuCount === v)}
                onClick={() => setGpuCount(v)}
                aria-pressed={gpuCount === v}
              >
                {String(v)}
              </Button>
            ))}
          </div>
        </div>
      </fieldset>

      <div className="space-y-2">
        <p className="text-xs text-[oklch(0.50_0.02_55)] text-center">Estimate — not charged. Typical error ±15%.</p>
        <Button type="submit" variant="default" size="default" className="w-full" disabled={loading || !activeOrgId} aria-busy={loading}>
          {loading ? 'Estimating…' : 'Estimate'}
        </Button>
      </div>

      {dateError ? (
        <div className="rounded bg-red-50 border border-red-200 p-3 text-sm text-red-700" role="alert">
          {dateError}
        </div>
      ) : null}

      <div aria-live="polite" role="status" className="space-y-2">
        {err ? (
          <div className="space-y-2">
            <div className="rounded bg-red-50 border border-red-200 p-3 text-sm text-red-700" role="alert">
              {err}
            </div>
            <Button variant="outline" size="sm" type="button" onClick={() => void handleEstimate()}>
              Retry
            </Button>
          </div>
        ) : null}

        {result ? (
          <div className="space-y-2">
            <div className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3 text-sm" role="status">
              {costText ? (
                <>
                  Est. {costText} · {modelSizeB}B · {method} · {datasetRows.toLocaleString()} rows · {epochs} epoch{epochs > 1 ? 's' : ''} on{' '}
                  {gpuCount}×{gpuType} — not charged
                </>
              ) : (
                <>Estimated — see details</>
              )}
            </div>
            <JsonActions data={result} />
          </div>
        ) : !err ? (
          <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-center text-sm text-[oklch(0.50_0.02_55)]">
            Pick a model size and training setup to preview cost.
          </div>
        ) : null}
      </div>
    </form>
  )
}
