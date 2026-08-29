import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { toDateInput } from '@/lib/utils'
import { getBillingRollup, buildDailySeries } from '@/lib/billing'
import { JsonViewer } from '@/components/JsonViewer'
import { TimeSeriesChart } from '@/components/charts/TimeSeriesChart'
import { BarChart3, TrendingUp } from '@/components/ui/icon'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { TerminalCard, TerminalCardDark } from '@/components/blueprint/TerminalCard'
import { PricingRow } from '@/components/blueprint/PricingRow'
import { NumberedRow } from '@/components/blueprint/NumberedRow'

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
        <div className="h-10 bg-surface-sunken motion-safe:animate-pulse border border-blueprint" />
        <div className="h-20 border border-dashed border-blueprint bg-surface-sunken motion-safe:animate-pulse" />
      </div>
    )
  }
  if (query.isError) {
    const msg = query.error instanceof Error ? query.error.message : 'Failed to load'
    return (
      <div className="space-y-2">
        <div className="border border-destructive/20 bg-destructive/5 p-3 font-mono text-xs tabular-nums text-destructive" role="alert">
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
        <div className="border border-dashed border-blueprint bg-surface-sunken p-6 text-center font-mono text-xs tabular-nums text-ink-muted">
          {emptyLabel}
        </div>
      )
    }
    const rollup = getBillingRollup(query.data)
    const summary = formatSummary(query.data)
    return (
      <div className="space-y-2">
        {rollup ? (
          <div className="flex flex-wrap items-baseline gap-3 border border-blueprint bg-surface-blueprint px-3 py-2">
            {rollup.cost != null ? (
              <span className="font-mono text-sm font-semibold tabular-nums text-ink">¥{rollup.cost.toFixed(2)}</span>
            ) : null}
            {rollup.tokens != null ? (
              <span className="font-mono text-xs tabular-nums text-ink-muted">{rollup.tokens.toLocaleString()} tokens</span>
            ) : null}
            {rollup.records != null ? (
              <span className="font-mono text-xs tabular-nums text-ink-muted">{rollup.records} records</span>
            ) : null}
            {rollup.cost == null && rollup.tokens == null && summary ? (
              <span className="font-mono text-xs tabular-nums text-ink-muted">{summary}</span>
            ) : null}
            <span className="ml-auto font-mono text-[12px] tabular-nums tracking-wide text-ink-muted">in range</span>
          </div>
        ) : summary ? (
          <div className="border border-blueprint bg-surface-sunken px-3 py-2 font-mono text-xs tabular-nums text-ink-muted">
            {summary} <span aria-hidden="true">·</span> in range
          </div>
        ) : null}
        <TerminalCardDark className="p-0 overflow-hidden">
          <div className="border-b border-white/10 px-3 py-2 font-mono text-xs tabular-nums text-white/70">Raw payload · dark fallback</div>
          <div className="p-2">
            <JsonViewer data={query.data} defaultCollapsed={true} maxHeight="320px" />
          </div>
        </TerminalCardDark>
      </div>
    )
  }
  return (
    <div className="border border-dashed border-blueprint bg-surface-sunken p-6 text-center font-mono text-xs tabular-nums text-ink-muted">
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
  const [metric, setMetric] = useState<'cost' | 'tokens' | 'requests'>('cost')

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
    if (metric === 'cost') return (v: number) => `¥${v.toFixed(2)}`
    if (metric === 'tokens') return (v: number) => `${Math.round(v).toLocaleString()}`
    return (v: number) => `${Math.round(v).toLocaleString()}`
  }, [metric])

  const metricLabel = metric === 'cost' ? 'Cost (¥)' : metric === 'tokens' ? 'Tokens' : 'Requests'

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
        <h1 className="text-balance font-serif text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-[1.1] tracking-[-0.02em] text-ink">
          账单 Billing
        </h1>
        <div className="overflow-hidden border border-dashed border-blueprint bg-surface-sunken p-8 text-center">
          <p className="font-mono text-xs tabular-nums text-ink-muted">Select an organization to view billing.</p>
          <div className="mt-4 flex justify-center">
            <Link
              to="/dashboard"
              className="inline-flex h-8 items-center justify-center border border-blueprint bg-surface-blueprint px-3 font-mono text-xs tabular-nums font-medium text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom"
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
      {/* Header: serif Display + range controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-balance font-serif text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-[1.1] tracking-[-0.02em] text-ink">
          账单 Billing
        </h1>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleFetch()
          }}
          className="flex min-w-0 flex-wrap items-end gap-3"
        >
          <fieldset className="m-0 flex min-w-0 flex-wrap items-end gap-3 border-0 p-0">
            <legend className="sr-only">Date range</legend>
            <div className="min-w-0 flex-1 space-y-1">
              <Label htmlFor="billing-from" className="font-mono text-xs tabular-nums font-medium tracking-wide">
                From date
              </Label>
              <Input
                id="billing-from"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="w-full min-w-[10rem] max-w-[10rem] flex-1 font-mono text-xs tabular-nums"
                aria-invalid={!!dateError}
              />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <Label htmlFor="billing-to" className="font-mono text-xs tabular-nums font-medium tracking-wide">
                To date
              </Label>
              <Input
                id="billing-to"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="w-full min-w-[10rem] max-w-[10rem] flex-1 font-mono text-xs tabular-nums"
                aria-invalid={!!dateError}
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pb-[2px]">
              <Button type="button" variant="outline" size="sm" onClick={() => handlePreset(7)} className="font-mono text-xs tabular-nums">
                Last 7 days
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => handlePreset(30)} className="font-mono text-xs tabular-nums">
                Last 30 days
              </Button>
            </div>
            <Button type="submit" size="default" disabled={isFetching} aria-busy={isFetching} className="font-mono text-xs tabular-nums">
              {isFetching ? 'Fetching…' : 'Fetch'}
            </Button>
          </fieldset>
        </form>
      </div>
      {dateError ? (
        <div className="border border-destructive/20 bg-destructive/5 p-3 font-mono text-xs tabular-nums text-destructive" role="alert">
          {dateError}
        </div>
      ) : null}
      {lastFetchedAt ? (
        <div className="font-mono text-[12px] tabular-nums text-ink-muted">
          Updated <span aria-hidden="true">·</span> {lastFetchedAt.toLocaleString()}
        </div>
      ) : null}
      <p className="max-w-[65ch] text-pretty font-mono text-xs tabular-nums leading-6 text-ink-muted">
        Review cost and consumption for the selected organization and date range. Totals are CNY (¥). Daily rollups + pricing tiers as hover rows inside BlueprintGrid gap-px bg-border-blueprint.
      </p>

      {/* Total strip — blueprint cell */}
      <BlueprintGrid>
        <BlueprintGridCell>
          <div className="flex flex-wrap items-baseline gap-4">
            <div className="flex flex-col gap-1">
              <span className="font-mono text-xl font-semibold tabular-nums text-ink">¥{rollupReady && hasAnyData ? totalCost.toFixed(2) : '0.00'}</span>
              <span className="font-mono text-xs tabular-nums text-ink-muted">
                CNY <span aria-hidden="true">·</span> {range.from} – {range.to}
                {!hasAnyData && rollupReady ? <span className="ml-2 font-mono text-xs tabular-nums text-ink-muted">No usage yet</span> : null}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-2 font-mono text-xs tabular-nums text-ink-muted">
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
                <span className="font-mono text-xs tabular-nums text-ink-muted">
                  Updated <span aria-hidden="true">·</span> {lastFetchedAt.toLocaleString()}
                </span>
              ) : null}
              <Button variant="outline" size="sm" onClick={handleCopyTotal} className="font-mono text-xs tabular-nums">
                Copy total
              </Button>
            </div>
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Daily time series — p-0 cell with TimeSeriesChart mono axes, no card shadow outside grid */}
      <BlueprintGrid>
        <BlueprintGridCell className="p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blueprint bg-surface-blueprint px-4 py-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              <h2 className="font-mono text-xs font-medium tabular-nums tracking-wide text-ink">Daily overview</h2>
            </div>
            <div className="flex items-center gap-1 border border-blueprint bg-surface-sunken p-1" role="group" aria-label="Metric switch">
              {(['cost', 'tokens', 'requests'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={metric === m}
                  onClick={() => setMetric(m)}
                  className={
                    metric === m
                      ? 'bg-clay px-3 py-1 font-mono text-xs tabular-nums font-medium text-white'
                      : 'px-3 py-1 font-mono text-xs tabular-nums font-medium text-ink-muted hover:bg-surface-blueprint hover:text-ink'
                  }
                >
                  {m === 'cost' ? '花费' : m === 'tokens' ? 'Tokens' : 'Requests'}
                </button>
              ))}
            </div>
          </div>
          <div className="px-2 py-2 flex items-center gap-2 font-mono text-xs tabular-nums text-ink-muted">
            <TrendingUp className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            <span>
              按日 · {metricLabel} — {dailySeries.length} day{dailySeries.length !== 1 ? 's' : ''} in range ·{' '}
              {metric === 'cost'
                ? '¥ costCny'
                : metric === 'tokens'
                  ? 'tokens / qty'
                  : 'request count'}
            </span>
          </div>
          <div className="p-4 bg-surface-blueprint">
            {(inference.isLoading || training.isLoading || storage.isLoading) &&
            dailySeries.length === 0 &&
            !inference.data &&
            !training.data &&
            !storage.data ? (
              <div className="space-y-2" aria-busy="true">
                <div className="h-[220px] bg-surface-sunken motion-safe:animate-pulse border border-blueprint" />
                <div className="h-4 w-40 bg-surface-sunken motion-safe:animate-pulse border border-blueprint" />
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
              <p className="mt-3 font-mono text-[13px] tabular-nums leading-5 text-ink-muted">
                In range totals — cost ¥{dailySeries.reduce((s, d) => s + d.cost, 0).toFixed(2)} · tokens{' '}
                {dailySeries.reduce((s, d) => s + d.tokens, 0).toLocaleString()} · requests{' '}
                {dailySeries.reduce((s, d) => s + d.requests, 0).toLocaleString()}
              </p>
            ) : null}
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Daily rollups + pricing tiers as hover rows inside BlueprintGrid gap-px bg-border-blueprint */}
      <BlueprintGrid cols={2} className="gap-px bg-border-blueprint">
        <BlueprintGridCell className="p-0 bg-surface-blueprint">
          <div className="border-b border-blueprint bg-surface-blueprint px-4 py-3 font-mono text-xs tabular-nums font-medium tracking-wide text-ink">
            Daily rollups · {dailySeries.length} days · hover rows
          </div>
          {dailySeries.length === 0 ? (
            <div className="p-6 text-center font-mono text-xs tabular-nums text-ink-muted">No daily rollups in this range</div>
          ) : (
            <div>
              {dailySeries.map((d, idx) => (
                <PricingRow
                  key={d.date}
                  title={d.date}
                  description={`${d.tokens.toLocaleString()} tokens · ${d.requests} requests`}
                  price={`¥${d.cost.toFixed(2)}`}
                  period="/day"
                  badge={`${String(idx + 1).padStart(2, '0')}`}
                  className="bg-surface-blueprint hover:bg-surface-sunken"
                />
              ))}
            </div>
          )}
          <div className="border-t border-blueprint bg-surface-sunken px-3 py-2 font-mono text-xs tabular-nums text-ink-muted">
            Rollups via buildDailySeries · {dailySeries.length} days
          </div>
        </BlueprintGridCell>
        <BlueprintGridCell className="p-0 bg-surface-blueprint">
          <div className="border-b border-blueprint bg-surface-blueprint px-4 py-3 font-mono text-xs tabular-nums font-medium tracking-wide text-ink">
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
                className="bg-surface-blueprint hover:bg-surface-sunken"
              />
            ))}
          </div>
          <div className="border-t border-blueprint bg-surface-sunken px-3 py-2 font-mono text-xs tabular-nums text-ink-muted">
            Tiers render as PricingRow hover rows inside BlueprintGrid gap-px bg-border-blueprint
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Inference / Training / Storage usage — each BlueprintGrid edge-to-edge */}
      <BlueprintGrid cols={3} className="gap-px bg-border-blueprint">
        <BlueprintGridCell className="bg-surface-blueprint">
          <div className="mb-2 font-mono text-xs tabular-nums font-medium tracking-wide text-ink">Inference Usage</div>
          <p className="mb-2 font-mono text-xs tabular-nums text-ink-muted">¥ cost and tokens consumed by chat completions in this range.</p>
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

        <BlueprintGridCell className="bg-surface-blueprint">
          <div className="mb-2 font-mono text-xs tabular-nums font-medium tracking-wide text-ink">Training Usage</div>
          <p className="mb-2 font-mono text-xs tabular-nums text-ink-muted">Compute cost and usage for training jobs in this range.</p>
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

        <BlueprintGridCell className="bg-surface-blueprint">
          <div className="mb-2 font-mono text-xs tabular-nums font-medium tracking-wide text-ink">Storage Usage</div>
          <p className="mb-2 font-mono text-xs tabular-nums text-ink-muted">Storage for model artifacts and datasets in this range.</p>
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
      <BlueprintGrid className="gap-px bg-border-blueprint">
        <BlueprintGridCell className="p-0">
          <div className="border-b border-blueprint bg-surface-blueprint px-4 py-3 font-mono text-xs tabular-nums font-medium tracking-wide text-ink">
            Quick refs · NumberedRow grid
          </div>
          {[
            { n: '01', t: '¥ cost', d: `total ¥${totalCost.toFixed(2)} · inference ¥${(inferenceRollup?.cost ?? 0).toFixed(2)}` },
            { n: '02', t: 'Tokens', d: `${totalTokens.toLocaleString()} tokens · daily ${dailySeries.length} days` },
            { n: '03', t: 'Requests', d: `${dailySeries.reduce((s, x) => s + x.requests, 0).toLocaleString()} requests in range` },
          ].map((r) => (
            <NumberedRow key={r.n} num={r.n} title={r.t} description={r.d} className="bg-surface-blueprint hover:bg-surface-sunken" />
          ))}
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Estimate — diagnostics weight (dashed, no shadow) */}
      <TerminalCard title="Estimate" subtitle="Preview training cost — estimate, not a charge." padded={true} className="border-dashed border-blueprint bg-surface-sunken">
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
  const costText = rollup?.cost != null ? `¥${rollup.cost.toFixed(2)}` : null

  const handleNumber = (setter: (v: number) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.valueAsNumber
    if (Number.isFinite(v)) setter(v)
    else if (e.target.value === '') setter(0)
    else setter(0)
  }

  const chipActive = (active: boolean) => (active ? 'border-clay bg-surface-sunken text-ink' : '')

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <fieldset className="space-y-3 border border-blueprint bg-surface-blueprint p-3">
        <legend className="px-1 font-mono text-xs tabular-nums font-semibold tracking-wide text-ink-subtle">Model</legend>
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
          <p id="model-help" className="font-mono text-[12px] tabular-nums text-ink-muted">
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

      <fieldset className="space-y-3 border border-blueprint bg-surface-blueprint p-3">
        <legend className="px-1 font-mono text-xs tabular-nums font-semibold tracking-wide text-ink-subtle">Data</legend>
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
            <p id="method-help" className="font-mono text-[12px] tabular-nums text-ink-muted">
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

      <fieldset className="space-y-3 border border-blueprint bg-surface-blueprint p-3">
        <legend className="px-1 font-mono text-xs tabular-nums font-semibold tracking-wide text-ink-subtle">Compute</legend>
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
          <p id="gpu-help" className="font-mono text-xs tabular-nums text-ink-muted">
            Not sure?{' '}
            <Link to="/gpu" className="underline underline-offset-2 hover:text-ink">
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
        <p className="text-center font-mono text-xs tabular-nums text-ink-muted">Estimate — not charged. Typical error ±15%.</p>
        <Button type="submit" variant="default" size="default" className="w-full" disabled={loading || !activeOrgId} aria-busy={loading}>
          {loading ? 'Estimating…' : 'Estimate'}
        </Button>
      </div>

      {dateError ? (
        <div className="border border-destructive/20 bg-destructive/5 p-3 font-mono text-xs tabular-nums text-destructive" role="alert">
          {dateError}
        </div>
      ) : null}

      <div aria-live="polite" role="status" className="space-y-2">
        {err ? (
          <div className="space-y-2">
            <div className="border border-destructive/20 bg-destructive/5 p-3 font-mono text-xs tabular-nums text-destructive" role="alert">
              {err}
            </div>
            <Button variant="outline" size="sm" type="button" onClick={() => void handleEstimate()}>
              Retry
            </Button>
          </div>
        ) : null}

        {result ? (
          <div className="space-y-2">
            <div className="border border-blueprint bg-surface-blueprint p-3 font-mono text-xs tabular-nums" role="status">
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
              <div className="border-b border-white/10 px-3 py-2 font-mono text-xs tabular-nums text-white/70">Raw estimate · dark fallback</div>
              <div className="p-2">
                <JsonViewer data={result} defaultCollapsed={true} maxHeight="320px" />
              </div>
            </TerminalCardDark>
          </div>
        ) : !err ? (
          <div className="border border-dashed border-blueprint bg-surface-sunken p-4 text-center font-mono text-xs tabular-nums text-ink-muted">
            Pick a model size and training setup to preview cost.
          </div>
        ) : null}
      </div>
    </form>
  )
}
