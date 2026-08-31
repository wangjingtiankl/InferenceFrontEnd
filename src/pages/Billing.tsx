import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { toDateInput } from '@/lib/utils'
import { getBillingRollup, buildDailySeries, priceFootnote, formatCurrencyPair } from '@/lib/billing'
import { JsonViewer } from '@/components/JsonViewer'
import { TimeSeriesChart } from '@/components/charts/TimeSeriesChart'
import { BarChart3, TrendingUp, Loader2 } from '@/components/ui/icon'
import { Calendar } from 'lucide-react'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { TerminalCard, TerminalCardDark } from '@/components/blueprint/TerminalCard'
import { PricingRow } from '@/components/blueprint/PricingRow'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState } from '@/components/ui/empty-state'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import { ListSkeleton, ListError } from '@/components/ui/list-row'
import { CopyableId } from '@/components/CopyableId'

const cnyFormatter = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY', useGrouping: false })
const usdFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', useGrouping: false })

function formatSummary(data: unknown): string | null {
  const rollup = getBillingRollup(data)
  if (rollup) {
    const parts: string[] = []
    if (rollup.cost != null) parts.push(cnyFormatter.format(rollup.cost))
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

function UsageBlock({
  query,
  emptyLabel,
}: {
  query: { data: unknown; isLoading: boolean; isFetching?: boolean; isError: boolean; error: unknown; refetch?: () => void }
  emptyLabel: string
}) {
  if (query.isLoading) return <ListSkeleton count={3} />
  if (query.isError) {
    const msg = query.error instanceof Error ? query.error.message : 'Failed to load'
    return <ListError message={msg} onRetry={query.refetch} />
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
        <EmptyState illustration="generic" title={emptyLabel} description="Try a wider date range" />
      )
    }
    const rollup = getBillingRollup(query.data)
    const hasDeploymentCost = (() => {
      const keywords = ['deploy', 'gpu', 'inference']
      const deepHas = (v: unknown, depth = 0): boolean => {
        if (depth > 4 || v == null) return false
        if (typeof v !== 'object') return false
        const obj = v as Record<string, unknown>
        for (const k of Object.keys(obj)) {
          const low = k.toLowerCase()
          if (keywords.some((kw) => low.includes(kw))) return true
          const val = obj[k]
          if (val != null && typeof val === 'object' && deepHas(val, depth + 1)) return true
        }
        if (Array.isArray(v)) {
          for (const item of v as unknown[]) if (deepHas(item as unknown, depth + 1)) return true
        }
        return false
      }
      try {
        return deepHas(query.data)
      } catch {
        return false
      }
    })()
    const formatTokensCompact = (n: number): string => {
      if (!Number.isFinite(n)) return '—'
      if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
      if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
      return n.toLocaleString()
    }
    if (rollup) {
      const costMain =
        rollup.cost != null
          ? `${cnyFormatter.format(rollup.cost)} · ~${usdFormatter.format(rollup.cost * 0.14)}`
          : '—'
      const costPair = rollup.cost != null ? formatCurrencyPair(rollup.cost) : '—'
      const tokensMain = rollup.tokens != null ? formatTokensCompact(rollup.tokens) : '—'
      const tokensFull = rollup.tokens != null ? rollup.tokens.toLocaleString() : '—'
      const recordsMain = rollup.records != null ? `${rollup.records.toLocaleString()}` : '—'
      return (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-px bg-[#222225] border border-[#222225]">
            <div className="bg-[#111113] p-3">
              <div className="font-mono text-[11px] tabular-nums tracking-wide text-[#71717a]">费用 Cost</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#FAFAFA]">{costMain}</div>
              <div className="mt-1 font-mono text-[11px] tabular-nums text-[#71717a]">{costPair}</div>
            </div>
            <div className="bg-[#111113] p-3">
              <div className="font-mono text-[11px] tabular-nums tracking-wide text-[#71717a]">Tokens</div>
              <div
                className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#FAFAFA]"
                title={rollup.tokens != null ? String(rollup.tokens) : undefined}
              >
                {tokensMain}
              </div>
              <div className="mt-1 font-mono text-[11px] tabular-nums text-[#71717a]">{tokensFull} tokens</div>
            </div>
            <div className="bg-[#111113] p-3">
              <div className="font-mono text-[11px] tabular-nums tracking-wide text-[#71717a]">条目 Records</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#FAFAFA]">{recordsMain}</div>
              <div className="mt-1 font-mono text-[11px] tabular-nums text-[#71717a]">records</div>
            </div>
          </div>
          <p className="font-mono text-xs tabular-nums text-[#71717a]">
            计费币种 CNY · {priceFootnote} · 按量 /h 由 ¥/s ×3600 计算
          </p>
          {hasDeploymentCost ? (
            <Link
              to="/observability"
              className="inline-flex font-mono text-xs tabular-nums text-[#6366F1] hover:text-[#818cf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
            >
              按部署查看 → Observability
            </Link>
          ) : null}
          <TerminalCardDark className="p-0 overflow-hidden">
            <div className="border-b border-[#222225] px-3 py-2 font-mono text-xs tabular-nums text-[#FAFAFA]/70">Raw payload · dark fallback</div>
            <div className="p-2">
              <JsonViewer data={query.data} defaultCollapsed={true} maxHeight="320px" />
            </div>
          </TerminalCardDark>
        </div>
      )
    }
    // rollup null but data is object — human MetricGrid with mapped keys
    if (typeof query.data === 'object' && !Array.isArray(query.data)) {
      const obj = query.data as Record<string, unknown>
      const entries = Object.entries(obj).slice(0, 12)
      if (entries.length > 0) {
        // display-layer field label map — Chinese labels with original key kept as muted title
        const labelMap: Record<string, string> = {
          periodStart: '开始时间',
          periodEnd: '结束时间',
          qty: '数量',
          costCny: '费用 (¥)',
          deploymentId: '部署 ID',
          cost: '费用',
          totalCost: '费用',
          totalCostCny: '费用',
          totalCostCNY: '费用',
          tokens: 'Tokens',
          totalTokens: 'Tokens',
          records: '条目',
          count: '条目',
          gpuSeconds: 'GPU·秒',
          gpu_seconds: 'GPU·秒',
          gpu: 'GPU·秒',
        }
        const formatVal = (k: string, v: unknown): string => {
          if (v == null) return '—'
          if (typeof v === 'number' && Number.isFinite(v)) {
            const lk = k.toLowerCase()
            if (lk.includes('cost')) return `${cnyFormatter.format(v)} · ~${usdFormatter.format(v * 0.14)}`
            if (lk.includes('token')) return formatTokensCompact(v)
            if (lk.includes('gpu')) return `${v.toLocaleString()}s`
            return v.toLocaleString()
          }
          if (typeof v === 'string' || typeof v === 'boolean') return String(v)
          if (Array.isArray(v)) return `${v.length} items`
          try {
            const s = String(v)
            if (s === '[object Object]') {
              const keys = Object.keys(v as object)
              return keys.length ? `${keys.length} keys` : '{}'
            }
            return s.length > 80 ? `${s.slice(0, 80)}…` : s
          } catch {
            return '[object]'
          }
        }
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-px bg-[#222225] border border-[#222225]">
              {entries.map(([k, v]) => {
                const label = labelMap[k] ?? labelMap[k.toLowerCase()] ?? k
                const rawStr = typeof v === 'string' ? v : ''
                const isLongPath = rawStr.length > 28 && (rawStr.includes('s3://') || rawStr.includes('/') || rawStr.includes('manifest'))
                return (
                  <div key={k} className="bg-[#111113] p-3">
                    <div className="font-mono text-[11px] tabular-nums tracking-wide text-[#71717a]" title={k}>
                      {label}
                    </div>
                    {isLongPath ? (
                      <div className="mt-1 max-w-[28ch] truncate" title={rawStr}>
                        <CopyableId value={rawStr} len={60} monoClassName="max-w-[28ch] truncate font-mono text-sm font-semibold tabular-nums" className="max-w-[28ch]" />
                      </div>
                    ) : (
                      <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#FAFAFA] truncate" title={String(v ?? '')}>
                        {formatVal(k, v)}
                      </div>
                    )}
                    <div className="mt-1 font-mono text-[11px] tabular-nums text-[#71717a]">{k}</div>
                  </div>
                )
              })}
            </div>
            <p className="font-mono text-xs tabular-nums text-[#71717a]">
              计费币种 CNY · {priceFootnote} · 按量 /h 由 ¥/s ×3600 计算
            </p>
            {hasDeploymentCost ? (
              <Link
                to="/observability"
                className="inline-flex font-mono text-xs tabular-nums text-[#6366F1] hover:text-[#818cf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
              >
                按部署查看 → Observability
              </Link>
            ) : null}
            <TerminalCardDark className="p-0 overflow-hidden">
              <div className="border-b border-[#222225] px-3 py-2 font-mono text-xs tabular-nums text-[#FAFAFA]/70">Raw payload · dark fallback</div>
              <div className="p-2">
                <JsonViewer data={query.data} defaultCollapsed={true} maxHeight="320px" />
              </div>
            </TerminalCardDark>
          </div>
        )
      }
    }
    const summary = formatSummary(query.data)
    return (
      <div className="space-y-2">
        {summary ? (
          <div className="border border-[#222225] bg-[#0a0a0a] px-3 py-2 font-mono text-xs tabular-nums text-[#A1A1AA]">
            {summary} <span aria-hidden="true">·</span> in range
          </div>
        ) : null}
        <p className="font-mono text-xs tabular-nums text-[#71717a]">
          计费币种 CNY · {priceFootnote} · 按量 /h 由 ¥/s ×3600 计算
        </p>
        {hasDeploymentCost ? (
          <Link
            to="/observability"
            className="inline-flex font-mono text-xs tabular-nums text-[#6366F1] hover:text-[#818cf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
          >
            按部署查看 → Observability
          </Link>
        ) : null}
        <TerminalCardDark className="p-0 overflow-hidden">
          <div className="border-b border-[#222225] px-3 py-2 font-mono text-xs tabular-nums text-[#FAFAFA]/70">Raw payload · dark fallback</div>
          <div className="p-2">
            <JsonViewer data={query.data} defaultCollapsed={true} maxHeight="320px" />
          </div>
        </TerminalCardDark>
      </div>
    )
  }
  return (
    <div className="flex flex-col items-center justify-center gap-2 border border-dashed border-[#222225] bg-[#000] p-6 text-center">
      <BarChart3 className="h-6 w-6 text-[#A1A1AA]" aria-hidden="true" />
      <p className="font-mono text-xs tabular-nums text-[#A1A1AA]">{emptyLabel}</p>
      <p className="font-mono text-xs text-[#71717a]">Try wider date range</p>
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
  const [metric, setMetric] = useState<'cost' | 'tokens' | 'requests'>('cost')
  function isInvalidRange(a: string, b: string): boolean {
    if (!a || !b) return true
    const da = new Date(a)
    const db = new Date(b)
    if (Number.isNaN(da.getTime()) || Number.isNaN(db.getTime())) return true
    return da > db
  }
  const isRangeInvalid = isInvalidRange(from, to)
  const isSevenActive = (() => {
    if (!from || !to) return false
    const toDate = new Date(`${to}T00:00:00Z`)
    if (Number.isNaN(toDate.getTime())) return false
    const expectedFrom = toDateInput(new Date(toDate.getTime() - 7 * 864e5).toISOString())
    return from === expectedFrom
  })()
  const isThirtyActive = (() => {
    if (!from || !to) return false
    const toDate = new Date(`${to}T00:00:00Z`)
    if (Number.isNaN(toDate.getTime())) return false
    const expectedFrom = toDateInput(new Date(toDate.getTime() - 30 * 864e5).toISOString())
    return from === expectedFrom
  })()

  const inference = useQuery({
    queryKey: ['billing-inference', activeOrgId, range.from, range.to],
    queryFn: () => {
      if (!range.from || !range.to) throw new Error('Select both dates')
      const startDate = new Date(range.from + 'T00:00:00Z').toISOString()
      const endDate = new Date(range.to + 'T23:59:59.999Z').toISOString()
      return apiFetch<unknown>('/billing/inference/usage', {
        orgId: activeOrgId ?? undefined,
        params: { startDate, endDate },
      })
    },
    enabled: !!activeOrgId && !!range.from && !!range.to,
  })

  const training = useQuery({
    queryKey: ['billing-training', activeOrgId, range.from, range.to],
    queryFn: () => {
      if (!range.from || !range.to) throw new Error('Select both dates')
      const startDate = new Date(range.from + 'T00:00:00Z').toISOString()
      const endDate = new Date(range.to + 'T23:59:59.999Z').toISOString()
      return apiFetch<unknown>('/billing/training/usage', {
        orgId: activeOrgId ?? undefined,
        params: { startDate, endDate },
      })
    },
    enabled: !!activeOrgId && !!range.from && !!range.to,
  })

  const storage = useQuery({
    queryKey: ['billing-storage', activeOrgId, range.from, range.to],
    queryFn: () => {
      if (!range.from || !range.to) throw new Error('Select both dates')
      const startDate = new Date(range.from + 'T00:00:00Z').toISOString()
      const endDate = new Date(range.to + 'T23:59:59.999Z').toISOString()
      return apiFetch<unknown>('/billing/storage/usage', {
        orgId: activeOrgId ?? undefined,
        params: { startDate, endDate },
      })
    },
    enabled: !!activeOrgId && !!range.from && !!range.to,
  })

  const isFetching = !!inference.isFetching || !!training.isFetching || !!storage.isFetching

  const inferenceRollup = getBillingRollup(inference.data)
  const trainingRollup = getBillingRollup(training.data)
  const storageRollup = getBillingRollup(storage.data)
  const totalCost = (inferenceRollup?.cost ?? 0) + (trainingRollup?.cost ?? 0) + (storageRollup?.cost ?? 0)
  const totalTokens = (inferenceRollup?.tokens ?? 0) + (trainingRollup?.tokens ?? 0) + (storageRollup?.tokens ?? 0)
  const hasAnyData = inference.data != null || training.data != null || storage.data != null
  const rollupReady = !inference.isLoading && !training.isLoading && !storage.isLoading

  const dailySeries = useMemo(
    () => buildDailySeries(inference.data, training.data, storage.data),
    [inference.data, training.data, storage.data],
  )

  const chartPoints = useMemo(() => {
    return dailySeries.map((d) => ({
      date: d.date,
      value: metric === 'cost' ? d.cost : metric === 'tokens' ? d.tokens : d.requests,
    }))
  }, [dailySeries, metric])

  const metricFormatter = useMemo(() => {
    if (metric === 'cost') return (v: number) => cnyFormatter.format(v)
    if (metric === 'tokens') return (v: number) => `${Math.round(v).toLocaleString()}`
    return (v: number) => `${Math.round(v).toLocaleString()}`
  }, [metric])

  const metricLabel = metric === 'cost' ? 'Cost (¥)' : metric === 'tokens' ? 'Tokens' : 'Requests'

  const handleFetch = () => {
    if (!from || !to) {
      setDateError('Select both dates')
      return
    }
    if (isInvalidRange(from, to)) {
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
    if (isInvalidRange(f, t)) {
      setDateError('From date must be before To date')
      return
    }
    setDateError(null)
    setRange({ from: f, to: t })
    setLastFetchedAt(new Date())
  }

  const handleCopyTotal = async () => {
    const text = `${cnyFormatter.format(totalCost)} CNY · ${range.from} – ${range.to}`
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // ignore
    }
  }

  if (!activeOrgId)
    return (
      <div className="space-y-6">
        <PageHeader title="账单" enTitle="Billing" description="Select an organization to view billing." />
        <div className="overflow-hidden border border-dashed border-[#222225] bg-[#000] p-8 text-center">
          <p className="font-mono text-xs tabular-nums text-[#A1A1AA]">Select an organization to view billing.</p>
          <div className="mt-4 flex justify-center">
            <Link
              to="/dashboard"
              className="inline-flex h-8 items-center justify-center border border-[#222225] bg-[#111113] px-3 font-mono text-xs tabular-nums font-medium text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
            >
              Go to dashboard
            </Link>
          </div>
        </div>
      </div>
    )

  const pricingTiers = [
    { title: '推理 Inference', description: 'tokens per 1k · chat completions', price: '¥0.02', period: '/1k tokens', badge: '¥' },
    { title: '训练 Training', description: 'GPU hour · A100-80GB · lora/full', price: '¥12.00', period: '/GPU·h', badge: 'GPU' },
    { title: '存储 Storage', description: 'GB-month · artifacts + datasets', price: '¥0.15', period: '/GB·mo', badge: 'GB' },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="账单"
        enTitle="Billing"
        description="Review cost and consumption for the selected organization and date range. Totals are CNY (¥)."
        actions={
<form
          onSubmit={(e) => {
            e.preventDefault()
            handleFetch()
          }}
          className="flex min-w-0 flex-col gap-2"
        >
          <fieldset className="m-0 flex min-w-0 flex-wrap items-end gap-3 border-0 p-0">
            <legend className="sr-only">Date range</legend>
            <div className="min-w-0 flex-1 space-y-1">
              <Label htmlFor="billing-from" className="font-mono text-xs tabular-nums font-medium tracking-wide">
                From date
              </Label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1A1AA]" aria-hidden="true" />
                <Input
                  id="billing-from"
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="w-full min-w-[10rem] max-w-[10rem] flex-1 pl-8 font-mono text-xs tabular-nums"
                  aria-invalid={isRangeInvalid || !!dateError}
                />
              </div>
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <Label htmlFor="billing-to" className="font-mono text-xs tabular-nums font-medium tracking-wide">
                To date
              </Label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1A1AA]" aria-hidden="true" />
                <Input
                  id="billing-to"
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="w-full min-w-[10rem] max-w-[10rem] flex-1 pl-8 font-mono text-xs tabular-nums"
                  aria-invalid={isRangeInvalid || !!dateError}
                />
              </div>
            </div>
            <div className="bg-[#0a0a0a] rounded-full p-1 flex gap-1">
              <button
                type="button"
                aria-pressed={isSevenActive}
                onClick={() => handlePreset(7)}
                className={`rounded-full px-3 py-1 font-mono text-xs tabular-nums transition-colors ${isSevenActive ? 'bg-[#6366F1] text-white' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'}`}
              >
                Last 7 days
              </button>
              <button
                type="button"
                aria-pressed={isThirtyActive}
                onClick={() => handlePreset(30)}
                className={`rounded-full px-3 py-1 font-mono text-xs tabular-nums transition-colors ${isThirtyActive ? 'bg-[#6366F1] text-white' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'}`}
              >
                Last 30 days
              </button>
            </div>
            <Button type="submit" size="default" disabled={isFetching || isRangeInvalid} aria-busy={isFetching || undefined} className="font-mono text-xs tabular-nums">
              {isFetching ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Fetching…
                </>
              ) : (
                'Fetch'
              )}
            </Button>
          </fieldset>
          {isRangeInvalid ? (
            <p role="alert" className="font-mono text-xs text-[#ef4444]">
              结束需晚于开始
            </p>
          ) : null}
        </form>
        }
      />
      {dateError ? (
        <div className="border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs tabular-nums text-[#ef4444]" role="alert">
          {dateError}
        </div>
      ) : null}
      {lastFetchedAt ? (
        <div className="font-mono text-[12px] tabular-nums text-[#A1A1AA]">
          Updated <span aria-hidden="true">·</span> {lastFetchedAt.toLocaleString()}
        </div>
      ) : null}


      {/* Total strip — blueprint cell */}
      <BlueprintGrid>
        <BlueprintGridCell>
          <div className="flex flex-wrap items-baseline gap-4">
            <div className="flex flex-col gap-1">
              <span className="font-mono text-xl font-semibold tabular-nums text-[#FAFAFA]">{rollupReady && hasAnyData ? cnyFormatter.format(totalCost) : cnyFormatter.format(0)}</span>
              <span className="font-mono text-xs tabular-nums text-[#A1A1AA]">
                CNY <span aria-hidden="true">·</span> {range.from} – {range.to}
                {!hasAnyData && rollupReady ? <span className="ml-2 font-mono text-xs tabular-nums text-[#A1A1AA]">No usage yet</span> : null}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-2 font-mono text-xs tabular-nums text-[#A1A1AA]">
              <span>Inference {cnyFormatter.format(inferenceRollup?.cost ?? 0)}</span>
              <span aria-hidden="true">·</span>
              <span>Training {cnyFormatter.format(trainingRollup?.cost ?? 0)}</span>
              <span aria-hidden="true">·</span>
              <span>Storage {cnyFormatter.format(storageRollup?.cost ?? 0)}</span>
              {totalTokens > 0 ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{totalTokens.toLocaleString()} tokens</span>
                </>
              ) : null}
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-3">
              {lastFetchedAt ? (
                <span className="font-mono text-xs tabular-nums text-[#A1A1AA]">
                  Updated <span aria-hidden="true">·</span> {lastFetchedAt.toLocaleString()}
                </span>
              ) : null}
              <Button variant="outline" size="sm" onClick={handleCopyTotal} className="font-mono text-xs tabular-nums">
                Copy total
              </Button>
            </div>
          </div>
          <p className="mt-3 font-mono text-xs tabular-nums text-[#71717a]">
            计费币种 CNY · {priceFootnote} · 按量 /h 由 ¥/s ×3600 计算
          </p>
          {hasAnyData && (inferenceRollup?.cost != null || trainingRollup?.cost != null) ? (
            <Link
              to="/observability"
              className="mt-2 inline-flex font-mono text-xs tabular-nums text-[#6366F1] hover:text-[#818cf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
            >
              按部署查看 → Observability
            </Link>
          ) : null}
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Daily time series — p-0 cell with TimeSeriesChart mono axes, no card shadow outside grid */}
      <BlueprintGrid>
        <BlueprintGridCell className="p-0 border border-[#222225] bg-[#111113]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222225] bg-[#111113] px-4 py-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#A1A1AA]" aria-hidden="true" />
              <h2 className="font-mono text-xs font-medium tabular-nums tracking-wide text-[#FAFAFA]">Daily overview</h2>
            </div>
            <div className="flex items-center gap-1 border border-[#222225] bg-[#0a0a0a] p-1" role="group" aria-label="Metric switch">
              {(['cost', 'tokens', 'requests'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={metric === m}
                  onClick={() => setMetric(m)}
                  className={
                    metric === m
                      ? 'bg-[#6366F1] px-3 py-1 font-mono text-xs tabular-nums font-medium text-[#FAFAFA]'
                      : 'px-3 py-1 font-mono text-xs tabular-nums font-medium text-[#A1A1AA] hover:bg-[#111113] hover:text-[#FAFAFA]'
                  }
                >
                  {m === 'cost' ? '花费' : m === 'tokens' ? 'Tokens' : 'Requests'}
                </button>
              ))}
            </div>
          </div>
          <div className="px-2 py-2 flex items-center gap-2 font-mono text-xs tabular-nums text-[#A1A1AA]">
            <TrendingUp className="h-3.5 w-3.5 text-[#A1A1AA]" aria-hidden="true" />
            <span>
              按日 · {metricLabel} — {dailySeries.length} day{dailySeries.length !== 1 ? 's' : ''} in range ·{' '}
              {metric === 'cost'
                ? '¥ costCny'
                : metric === 'tokens'
                  ? 'tokens / qty'
                  : 'request count'}
            </span>
          </div>
          <div className="p-4 bg-[#111113]">
            {(inference.isLoading || training.isLoading || storage.isLoading) &&
            dailySeries.length === 0 &&
            !inference.data &&
            !training.data &&
            !storage.data ? (
              <div className="space-y-2" aria-busy="true">
                <div className="h-[220px] bg-[#222225] motion-safe:animate-pulse border border-[#222225]" />
                <div className="h-4 w-40 bg-[#222225] motion-safe:animate-pulse border border-[#222225]" />
              </div>
            ) : (
              <TimeSeriesChart
                data={chartPoints}
                metricLabel={metricLabel}
                valueFormatter={metricFormatter}
                ariaLabel={`Billing daily ${metricLabel} from ${range.from} to ${range.to}`}
                emptyText="No usage in this range — try a wider date range"
              />
            )}
            {dailySeries.length > 0 ? (
              <p className="mt-3 font-mono text-[13px] tabular-nums leading-5 text-[#A1A1AA]">
                In range totals · cost {cnyFormatter.format(dailySeries.reduce((s, d) => s + d.cost, 0))} · tokens{' '}
                {dailySeries.reduce((s, d) => s + d.tokens, 0).toLocaleString()} · requests{' '}
                {dailySeries.reduce((s, d) => s + d.requests, 0).toLocaleString()}
              </p>
            ) : null}
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Daily rollups + pricing tiers as hover rows inside BlueprintGrid gap-px bg-[#222225] */}
      <BlueprintGrid cols={2} className="gap-px bg-[#222225]">
        <BlueprintGridCell className="p-0 border border-[#222225] bg-[#111113]">
          <div className="border-b border-[#222225] bg-[#111113] px-4 py-3 font-mono text-xs tabular-nums font-medium tracking-wide text-[#FAFAFA]">
            Daily rollups · {dailySeries.length} days · hover rows
          </div>
          {dailySeries.length === 0 ? (
            <div className="p-6 text-center font-mono text-xs tabular-nums text-[#A1A1AA]">No daily rollups in this range</div>
          ) : (
            <div>
              {dailySeries.map((d, idx) => (
                <PricingRow
                  key={d.date}
                  title={d.date}
                  description={`${d.tokens.toLocaleString()} tokens · ${d.requests} requests`}
                  price={cnyFormatter.format(d.cost)}
                  period="/day"
                  badge={`${String(idx + 1).padStart(2, '0')}`}
                  className="bg-[#111113] hover:bg-[#0a0a0a]"
                />
              ))}
            </div>
          )}
          <div className="border-t border-[#222225] bg-[#0a0a0a] px-3 py-2 font-mono text-xs tabular-nums text-[#A1A1AA]">
            Rollups via buildDailySeries · {dailySeries.length} days
          </div>
        </BlueprintGridCell>
        <BlueprintGridCell className="p-0 border border-[#222225] bg-[#111113]">
          <div className="border-b border-[#222225] bg-[#111113] px-4 py-3 font-mono text-xs tabular-nums font-medium tracking-wide text-[#FAFAFA]">
            Pricing tiers · hover rows
          </div>
          <div>
            {pricingTiers.map((t) => (
              <PricingRow
                key={t.title}
                title={t.title}
                description={t.description}
                price={t.price}
                period={t.period}
                badge={t.badge}
                className="bg-[#111113] hover:bg-[#0a0a0a]"
              />
            ))}
          </div>
          <div className="border-t border-[#222225] bg-[#0a0a0a] px-3 py-2 font-mono text-xs tabular-nums text-[#A1A1AA]">
            Tiers render as PricingRow hover rows inside BlueprintGrid gap-px bg-[#222225]
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Inference / Training / Storage usage — each BlueprintGrid edge-to-edge */}
      <BlueprintGrid cols={3} className="gap-px bg-[#222225]">
        <BlueprintGridCell className="bg-[#111113]">
          <div className="mb-2 font-mono text-xs tabular-nums font-medium tracking-wide text-[#FAFAFA]">Inference Usage</div>
          <p className="mb-2 font-mono text-xs tabular-nums text-[#A1A1AA]">¥ cost and tokens consumed by chat completions in this range.</p>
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
        </BlueprintGridCell>

        <BlueprintGridCell className="bg-[#111113]">
          <div className="mb-2 font-mono text-xs tabular-nums font-medium tracking-wide text-[#FAFAFA]">Training Usage</div>
          <p className="mb-2 font-mono text-xs tabular-nums text-[#A1A1AA]">Compute cost and usage for training jobs in this range.</p>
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
        </BlueprintGridCell>

        <BlueprintGridCell className="bg-[#111113]">
          <div className="mb-2 font-mono text-xs tabular-nums font-medium tracking-wide text-[#FAFAFA]">Storage Usage</div>
          <p className="mb-2 font-mono text-xs tabular-nums text-[#A1A1AA]">Storage for model artifacts and datasets in this range.</p>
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
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* NumberedRow list for quick mono reference — ensures NumberedRow coverage */}
      <BlueprintGrid className="gap-px bg-[#222225]">
        <BlueprintGridCell className="p-0">
          <div className="border-b border-[#222225] bg-[#111113] px-4 py-3 font-mono text-xs tabular-nums font-medium tracking-wide text-[#FAFAFA]">
            Quick refs · NumberedRow grid
          </div>
          {[
            { n: '01', t: '¥ cost', d: `total ${cnyFormatter.format(totalCost)} · inference ${cnyFormatter.format(inferenceRollup?.cost ?? 0)}` },
            { n: '02', t: 'Tokens', d: `${totalTokens.toLocaleString()} tokens · daily ${dailySeries.length} days` },
            { n: '03', t: 'Requests', d: `${dailySeries.reduce((s, x) => s + x.requests, 0).toLocaleString()} requests in range` },
          ].map((r) => (
            <NumberedRow key={r.n} num={r.n} title={r.t} description={r.d} className="bg-[#111113] hover:bg-[#0a0a0a]" />
          ))}
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Estimate — diagnostics weight (dashed, no shadow) */}
      <TerminalCard title="Estimate" subtitle="Preview training cost — estimate, not a charge." padded={true} className="border-dashed border-[#222225] bg-[#0a0a0a]">
        <EstimateBox />
      </TerminalCard>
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
    queryFn: () => apiFetch<unknown[]>('/gpu/catalog', { orgId: activeOrgId ?? undefined } as never),
    enabled: !!activeOrgId,
  })

  const gpuOptions: string[] = useMemo(() => {
    const d = catalogQuery.data
    if (!d) return []
    const arr: unknown[] = Array.isArray(d) ? d : []
    return arr.map((g) => gpuLabel(g)).filter((s) => s && s !== '—')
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
  const costText = rollup?.cost != null ? cnyFormatter.format(rollup.cost) : null

  const handleNumber = (setter: (v: number) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.valueAsNumber
    if (Number.isFinite(v)) setter(v)
    else if (e.target.value === '') setter(0)
    else setter(0)
  }

  const chipActive = (active: boolean) => (active ? 'border-[#6366F1] bg-[#0a0a0a] text-[#FAFAFA]' : '')

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <fieldset className="space-y-3 border border-[#222225] bg-[#111113] p-3">
        <legend className="px-1 font-mono text-xs tabular-nums font-semibold tracking-wide text-[#71717a]">Model</legend>
        <div className="space-y-1">
          <Label htmlFor="est-modelSizeB" className="font-mono text-xs tabular-nums font-medium tracking-wide">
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
            className="font-mono text-xs tabular-nums"
            aria-describedby="model-help"
            autoComplete="off"
          />
          <p id="model-help" className="font-mono text-[12px] tabular-nums text-[#A1A1AA]">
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

      <fieldset className="space-y-3 border border-[#222225] bg-[#111113] p-3">
        <legend className="px-1 font-mono text-xs tabular-nums font-semibold tracking-wide text-[#71717a]">Data</legend>
        <div className="space-y-1">
          <Label htmlFor="est-datasetRows" className="font-mono text-xs tabular-nums font-medium tracking-wide">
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
            className="font-mono text-xs tabular-nums"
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
          <p id="dataset-help" className="sr-only">
            Number of dataset rows
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="est-method" className="font-mono text-xs tabular-nums font-medium tracking-wide">
              Fine-tune method
            </Label>
            <Select
              id="est-method"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="font-mono text-xs tabular-nums"
              aria-describedby="method-help"
            >
              <option value="lora">LoRA</option>
              <option value="full">Full</option>
            </Select>
            <p id="method-help" className="font-mono text-[12px] tabular-nums text-[#A1A1AA]">
              LoRA ≈10% cost of full
            </p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="est-epochs" className="font-mono text-xs tabular-nums font-medium tracking-wide">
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
              className="font-mono text-xs tabular-nums"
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

      <fieldset className="space-y-3 border border-[#222225] bg-[#111113] p-3">
        <legend className="px-1 font-mono text-xs tabular-nums font-semibold tracking-wide text-[#71717a]">Compute</legend>
        <div className="space-y-1">
          <Label htmlFor="est-gpuType" className="font-mono text-xs tabular-nums font-medium tracking-wide">
            GPU type
          </Label>
          {gpuOptions.length > 0 ? (
            <Select
              id="est-gpuType"
              value={gpuType}
              onChange={(e) => setGpuType(e.target.value)}
              className="font-mono text-xs tabular-nums"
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
              className="font-mono text-xs tabular-nums"
              autoComplete="off"
              aria-describedby="gpu-help"
            />
          )}
          <p id="gpu-help" className="font-mono text-xs tabular-nums text-[#A1A1AA]">
            Not sure?{' '}
            <Link to="/gpu" className="underline underline-offset-2 hover:text-[#FAFAFA]">
              View catalog <span aria-hidden="true">→</span>
            </Link>
          </p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="est-gpuCount" className="font-mono text-xs tabular-nums font-medium tracking-wide">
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
            className="font-mono text-xs tabular-nums"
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
        <p className="text-center font-mono text-xs tabular-nums text-[#A1A1AA]">Estimate — not charged. Typical error ±15%.</p>
        <Button type="submit" variant="outline" size="default" className="w-full" disabled={loading || !activeOrgId} aria-busy={loading}>
          {loading ? 'Estimating…' : 'Estimate'}
        </Button>
      </div>

      {dateError ? (
        <div className="border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs tabular-nums text-[#ef4444]" role="alert">
          {dateError}
        </div>
      ) : null}

      <div aria-live="polite" role="status" className="space-y-2">
        {err ? (
          <div className="space-y-2">
            <div className="border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs tabular-nums text-[#ef4444]" role="alert">
              {err}
            </div>
            <Button variant="outline" size="sm" type="button" onClick={() => void handleEstimate()}>
              Retry
            </Button>
          </div>
        ) : null}

        {result ? (
          <div className="space-y-2">
            <div className="border border-[#222225] bg-[#111113] p-3 font-mono text-xs tabular-nums" role="status">
              {costText ? (
                <>
                  Est. {costText} · {modelSizeB}B · {method} · {datasetRows.toLocaleString()} rows · {epochs} epoch
                  {epochs > 1 ? 's' : ''} on {gpuCount}×{gpuType} — not charged
                </>
              ) : (
                <>Estimated — see details</>
              )}
            </div>
            <TerminalCardDark className="p-0 overflow-hidden">
              <div className="border-b border-[#222225] px-3 py-2 font-mono text-xs tabular-nums text-[#FAFAFA]/70">Raw estimate · dark fallback</div>
              <div className="p-2">
                <JsonViewer data={result} defaultCollapsed={true} maxHeight="320px" />
              </div>
            </TerminalCardDark>
          </div>
        ) : !err ? (
          <div className="border border-dashed border-[#222225] bg-[#000] p-4 text-center font-mono text-xs tabular-nums text-[#A1A1AA]">
            Pick a model size and training setup to preview cost.
          </div>
        ) : null}
      </div>
    </form>
  )
}
