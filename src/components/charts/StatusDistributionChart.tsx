import { PieChart, Activity } from '@/components/ui/icon'
import { stateBadge, stateColorHex } from '@/components/ui/badge'

type DistItem = { label: string; count: number }

type StatusDistributionChartProps = {
  title?: string
  data: DistItem[]
  emptyText?: string
  ariaLabel?: string
  color?: string
  getColor?: (label: string) => string
}

function totalCount(items: DistItem[]): number {
  let sum = 0
  for (const it of items) sum += it.count
  return sum
}

function barColorFor(label: string): string {
  const variant = stateBadge(label)
  // Unknown labels fallback to indigo (info) rather than muted gray, preserving prior semantics
  if (variant === 'secondary') return '#6366F1'
  return stateColorHex(label)
}

export function StatusDistributionChart({
  title,
  data,
  emptyText = 'No items yet',
  ariaLabel,
  color,
  getColor,
}: StatusDistributionChartProps) {
  const total = totalCount(data)
  const sorted = [...data].sort((a, b) => b.count - a.count)
  const summaryText =
    total === 0
      ? `${title ?? 'Distribution'}: no data`
      : `${title ?? 'Distribution'}: ${sorted.map((d) => `${d.label} ${d.count} (${((d.count / total) * 100).toFixed(0)}%)`).join(', ')}`

  if (total === 0 || data.length === 0) {
    return (
      <div role="img" aria-label={ariaLabel ?? `${title ?? 'Status distribution'} — no data`}>
        <div className="flex min-h-[180px] flex-col items-center justify-center border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center shadow-none">
          <PieChart className="h-6 w-6 text-enterprise-muted" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-enterprise-text">{emptyText}</p>
          <p className="mt-1 text-xs leading-5 text-enterprise-muted">{title ? `${title} will appear here once resources exist.` : 'Distribution appears once items exist.'}</p>
        </div>
        <table className="sr-only">
          <caption>{title ?? 'Status distribution'} — no data</caption>
          <thead>
            <tr>
              <th>Status</th>
              <th>Count</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={2}>{summaryText}</td>
            </tr>
          </tbody>
        </table>
        <p className="sr-only">{summaryText}</p>
      </div>
    )
  }

  // single-point graceful: 100% bar
  const max = Math.max(...sorted.map((d) => d.count))

  return (
    <div role="img" aria-label={ariaLabel ?? `${title ?? 'Status distribution'} with ${data.length} statuses`} className="space-y-3">
      {title ? (
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-enterprise-muted" aria-hidden="true" />
          <h4 className="font-mono text-xs font-medium tabular-nums tracking-wide text-enterprise-text">{title}</h4>
          <span className="font-mono text-xs tabular-nums tracking-wide text-enterprise-muted">· {total} total</span>
        </div>
      ) : null}

      <div className="space-y-2 border border-enterprise-border bg-enterprise-surface p-4 shadow-none">
        {sorted.map((item) => {
          const pct = total > 0 ? (item.count / total) * 100 : 0
          const widthPct = max > 0 ? (item.count / max) * 100 : 0
          const isSingle = data.length === 1
          const barColor = getColor ? getColor(item.label) : (color ?? barColorFor(item.label))
          return (
            <div key={item.label} className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-medium tabular-nums capitalize tracking-wide text-enterprise-text">{item.label.replaceAll('_', ' ')}</span>
                <span className="font-mono text-xs tabular-nums tracking-wide text-enterprise-muted">
                  {item.count} · {pct.toFixed(pct >= 10 ? 0 : 1)}%
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-enterprise-border" aria-hidden="true">
                <div
                  className="h-full rounded-full motion-transition"
                  style={{
                    width: `${Math.max(isSingle ? 100 : pct < 4 ? 4 : pct, widthPct > 0 ? widthPct : 0)}%`,
                    background: barColor,
                    minWidth: item.count > 0 ? '6px' : '0',
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>

      {/* visible summary mono axes */}
      <p className="font-mono text-xs tabular-nums tracking-wide text-enterprise-muted" aria-hidden="true">
        {sorted.length} status{sorted.length > 1 ? 'es' : ''} · leading {sorted[0]!.label.replaceAll('_', ' ')} ({sorted[0]!.count})
      </p>

      <table className="sr-only">
        <caption>
          {title ?? 'Status distribution'} — {total} items across {sorted.length} statuses
        </caption>
        <thead>
          <tr>
            <th scope="col">Status</th>
            <th scope="col">Count</th>
            <th scope="col">Share</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.label}</th>
              <td>{d.count}</td>
              <td>{((d.count / total) * 100).toFixed(1)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sr-only">{summaryText}</p>
    </div>
  )
}

// Convenience grouping for observability page — renders deployments + training side-by-side
type GroupedDistributionProps = {
  deployments: DistItem[]
  trainings: DistItem[]
}

export function GroupedStatusDistribution({ deployments, trainings }: GroupedDistributionProps) {
  const hasAny = deployments.length > 0 || trainings.length > 0
  if (!hasAny) {
    return (
      <StatusDistributionChart
        title="Status distribution"
        data={[]}
        emptyText="No deployments or jobs yet"
        ariaLabel="Deployment and training status distribution — no data"
      />
    )
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <StatusDistributionChart
        title="Deployments"
        data={deployments}
        emptyText="No deployments yet"
        ariaLabel={`Deployment states — ${deployments.length} states`}
        color="#6366F1"
      />
      <StatusDistributionChart
        title="Training jobs"
        data={trainings}
        emptyText="No training jobs yet"
        ariaLabel={`Training states — ${trainings.length} states`}
        color="#22c55e"
      />
    </div>
  )
}
