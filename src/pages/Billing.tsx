import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { toDateInput } from '@/lib/utils'

function formatSummary(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null
  const obj = data as Record<string, unknown>
  // common shapes: { usage, total, count, tokens, cost, items }
  if (Array.isArray(obj.usage)) return `records: ${obj.usage.length}`
  if (Array.isArray(obj.items)) return `items: ${obj.items.length}`
  if (Array.isArray(obj.data)) return `entries: ${(obj.data as unknown[]).length}`
  if (typeof obj.totalTokens === 'number') return `totalTokens: ${obj.totalTokens}`
  if (typeof obj.total === 'number') return `total: ${obj.total}`
  if (typeof obj.count === 'number') return `count: ${obj.count}`
  const keys = Object.keys(obj)
  if (keys.length === 0) return 'empty object'
  // fallback: show top-level keys
  return keys.slice(0, 4).join(', ')
}

function getBillingRollup(data: unknown): { records?: number; tokens?: number; cost?: number } | null {
  if (!data || typeof data !== 'object') return null
  const obj = data as Record<string, unknown>
  const unwrap = (v: unknown): Record<string, unknown> | null => {
    if (!v || typeof v !== 'object') return null
    const r = v as Record<string, unknown>
    if ('data' in r && r.data && typeof r.data === 'object') {
      const inner = r.data as Record<string, unknown>
      if ('usage' in inner || 'totalTokens' in inner || 'totalCost' in inner) return inner
      if (Array.isArray(r.data)) return { __array: r.data }
    }
    return r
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
  if (records == null && tokens == null && cost == null) return null
  return { records, tokens, cost }
}

function UsageBlock({
  query,
  emptyLabel,
}: {
  query: { data: unknown; isLoading: boolean; isError: boolean; error: unknown }
  emptyLabel: string
}) {
  if (query.isLoading) return <div className="text-sm text-zinc-500">Loading…</div>
  if (query.isError) {
    const msg = query.error instanceof Error ? query.error.message : 'Failed to load'
    return <div className="rounded bg-red-50 border border-red-200 p-3 text-sm text-red-700">{msg}</div>
  }
  if (query.data !== undefined && query.data !== null) {
    // treat empty array/object as empty for dashed state only when truly empty
    const isEmptyArray = Array.isArray(query.data) && query.data.length === 0
    const isEmptyObj =
      typeof query.data === 'object' &&
      !Array.isArray(query.data) &&
      Object.keys(query.data as object).length === 0
    // check nested empty
    const nested = query.data as Record<string, unknown>
    const nestedEmpty =
      nested &&
      typeof nested === 'object' &&
      (Array.isArray(nested.usage) && (nested.usage as unknown[]).length === 0 ||
        Array.isArray(nested.items) && (nested.items as unknown[]).length === 0 ||
        Array.isArray(nested.data) && (nested.data as unknown[]).length === 0)

    if (isEmptyArray || isEmptyObj || nestedEmpty) {
      return (
        <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-6 text-center text-sm text-[oklch(0.50_0.02_55)]">
          {emptyLabel}
        </div>
      )
    }
    const summary = formatSummary(query.data)
    const rollup = getBillingRollup(query.data)
    return (
      <div className="space-y-2">
        {rollup ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-3 py-2 font-mono text-xs text-[oklch(0.21_0.015_55)]">
            {rollup.cost != null ? <span className="font-semibold">¥{rollup.cost.toFixed(2)}</span> : null}
            {rollup.tokens != null ? <span>{rollup.tokens.toLocaleString()} tokens</span> : null}
            {rollup.records != null ? <span>{rollup.records} records</span> : null}
            <span className="ml-auto text-[oklch(0.50_0.02_55)]">in range</span>
          </div>
        ) : summary ? (
          <div className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-3 py-2 font-mono text-xs text-[oklch(0.50_0.02_55)]">{summary} · in range</div>
        ) : null}
        <details>
          <summary className="cursor-pointer font-mono text-xs text-[oklch(0.50_0.02_55)]">Raw JSON</summary>
          <pre className="mt-2 overflow-auto rounded bg-zinc-900 p-3 font-mono text-xs leading-relaxed text-zinc-100">
            {JSON.stringify(query.data, null, 2)}
          </pre>
        </details>
        {summary && !rollup ? <p className="font-mono text-xs text-[oklch(0.50_0.02_55)]">{summary}</p> : null}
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
  const [from, setFrom] = useState(() => toDateInput(new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString()))
  const [to, setTo] = useState(() => toDateInput(new Date().toISOString()))
  // range state applied to queries — updated via Fetch button (params via buildUrl → apiFetch params)
  const [range, setRange] = useState(() => ({ from: toDateInput(new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString()), to: toDateInput(new Date().toISOString()) }))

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

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>

  const handleFetch = () => {
    setRange({ from, to })
  }

  return (
    <div className="space-y-6">
      {/* Header: serif Display + range controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-[1.1] tracking-[-0.02em] text-balance text-[oklch(0.21_0.015_55)]">
          账单 Billing
        </h1>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="billing-from" className="text-xs font-medium">
              from
            </Label>
            <Input
              id="billing-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-40 font-mono text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="billing-to" className="text-xs font-medium">
              to
            </Label>
            <Input
              id="billing-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-40 font-mono text-xs"
            />
          </div>
          <Button
            size="lg"
            onClick={handleFetch}
            className="h-9"
          >
            Fetch
          </Button>
        </div>
      </div>
      <p className="max-w-[65ch] text-sm leading-6 text-[oklch(0.50_0.02_55)] text-pretty">
        Usage is org-scoped and range-bound. Each card fetches with <code className="font-mono text-xs">?orgId=&startDate=&endDate=</code>{' '}
        via <code className="font-mono text-xs">buildUrl</code> and renders the raw JSON in a{' '}
        <code className="font-mono text-xs">pre bg-zinc-900</code> block with a small mono summary.
      </p>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Inference Usage</CardTitle>
            <CardDescription>
              <code className="font-mono text-xs">GET /billing/inference/usage?orgId=&startDate=&endDate=</code>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <UsageBlock query={inference} emptyLabel="No inference usage in range" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Training Usage</CardTitle>
            <CardDescription>
              <code className="font-mono text-xs">GET /billing/training/usage?orgId=&startDate=&endDate=</code>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <UsageBlock query={training} emptyLabel="No training usage in range" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Storage Usage</CardTitle>
            <CardDescription>
              <code className="font-mono text-xs">GET /billing/storage/usage?orgId=&startDate=&endDate=</code>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <UsageBlock query={storage} emptyLabel="No storage usage in range" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Estimate</CardTitle>
          <CardDescription>
            <code className="font-mono text-xs">POST /billing/training/estimate</code> — preview GPU cost per range.
          </CardDescription>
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

  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="est-modelSizeB" className="text-xs">
            modelSizeB
          </Label>
          <Input
            id="est-modelSizeB"
            type="number"
            value={modelSizeB}
            onChange={(e) => setModelSizeB(Number(e.target.value))}
            className="font-mono text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="est-datasetRows" className="text-xs">
            datasetRows
          </Label>
          <Input
            id="est-datasetRows"
            type="number"
            value={datasetRows}
            onChange={(e) => setDatasetRows(Number(e.target.value))}
            className="font-mono text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="est-method" className="text-xs">
            method
          </Label>
          <select
            id="est-method"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 font-mono text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="lora">lora</option>
            <option value="full">full</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="est-epochs" className="text-xs">
            epochs
          </Label>
          <Input
            id="est-epochs"
            type="number"
            value={epochs}
            onChange={(e) => setEpochs(Number(e.target.value))}
            className="font-mono text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="est-gpuType" className="text-xs">
            gpuType
          </Label>
          <Input
            id="est-gpuType"
            value={gpuType}
            onChange={(e) => setGpuType(e.target.value)}
            placeholder="A100-80GB"
            className="font-mono text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="est-gpuCount" className="text-xs">
            gpuCount
          </Label>
          <Input
            id="est-gpuCount"
            type="number"
            value={gpuCount}
            onChange={(e) => setGpuCount(Number(e.target.value))}
            className="font-mono text-xs"
          />
        </div>
      </div>
      <Button
        size="lg"
        className="w-full"
        disabled={loading || !activeOrgId}
        onClick={async () => {
          setLoading(true)
          setErr(null)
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
        }}
      >
        {loading ? 'Estimating…' : 'Estimate'}
      </Button>
      {err ? <div className="rounded bg-red-50 border border-red-200 p-3 text-sm text-red-700">{err}</div> : null}
      {result ? (
        <pre className="overflow-auto rounded bg-zinc-900 p-3 font-mono text-xs leading-relaxed text-zinc-100">
          {JSON.stringify(result, null, 2)}
        </pre>
      ) : null}
      {!result && !err ? (
        <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-center text-sm text-[oklch(0.50_0.02_55)]">
          Fill modelSizeB, datasetRows, method, epochs, gpuType and gpuCount to preview cost.
        </div>
      ) : null}
    </div>
  )
}
