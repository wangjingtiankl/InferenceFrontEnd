import { TrendingUp } from '@/components/ui/icon'

type Point = { date: string; value: number }

type TimeSeriesChartProps = {
  data: Point[]
  metricLabel: string
  valueFormatter?: (v: number) => string
  emptyText?: string
  ariaLabel?: string
  color?: string
}

function formatTick(n: number): string {
  if (Math.abs(n) >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`
  if (Number.isInteger(n)) return String(n)
  return n.toFixed(2).replace(/\.00$/, '')
}

export function TimeSeriesChart({
  data,
  metricLabel,
  valueFormatter,
  emptyText = 'No data in this range',
  ariaLabel,
  color = 'var(--enterprise-indigo, #6366F1)',
}: TimeSeriesChartProps) {
  const fmt = valueFormatter ?? ((v: number) => formatTick(v))

  // hidden text alternative for screen readers
  const summaryText =
    data.length === 0
      ? `${metricLabel}: no data`
      : `${metricLabel}: ${data.map((p) => `${p.date} ${fmt(p.value)}`).join(', ')}`

  if (data.length === 0) {
    return (
      <div role="img" aria-label={ariaLabel ?? `${metricLabel} time series, no data`}>
        <div className="flex min-h-[220px] flex-col items-center justify-center border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center shadow-none">
          <TrendingUp className="h-6 w-6 text-enterprise-muted" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-enterprise-text">{emptyText}</p>
          <p className="mt-1 max-w-[32ch] text-xs leading-5 text-enterprise-muted">
            Try a wider date range. Daily aggregates appear here once usage is recorded.
          </p>
        </div>
        {/* screen reader table */}
        <table className="sr-only">
          <caption>{metricLabel} — daily values (no data)</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">{metricLabel}</th>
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

  // layout
  const W = 640
  const H = 220
  const PAD_L = 48
  const PAD_R = 16
  const PAD_T = 16
  const PAD_B = 32
  const plotW = W - PAD_L - PAD_R
  const plotH = H - PAD_T - PAD_B

  const values = data.map((d) => d.value)
  let yMin = Math.min(...values)
  let yMax = Math.max(...values)
  if (yMin === yMax) {
    const pad = Math.abs(yMin) < 1 ? 1 : Math.abs(yMin) * 0.2
    yMin = Math.max(0, yMin - pad)
    yMax = yMax + pad
    if (yMin === yMax) {
      yMin = Math.max(0, yMax - 1)
    }
  } else {
    const range = yMax - yMin
    const pad = range * 0.12
    yMin = Math.max(0, yMin - pad)
    yMax = yMax + pad
  }

  const yScale = (v: number) => PAD_T + (1 - (v - yMin) / (yMax - yMin || 1)) * plotH
  const xStep = data.length === 1 ? 0 : plotW / (data.length - 1)
  const xAt = (i: number) => (data.length === 1 ? PAD_L + plotW / 2 : PAD_L + i * xStep)

  const points = data.map((d, i) => ({ x: xAt(i), y: yScale(d.value), d }))

  // path for line
  let pathD = ''
  if (points.length === 1) {
    pathD = `M ${points[0]!.x} ${points[0]!.y} L ${points[0]!.x} ${points[0]!.y}`
  } else {
    pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  }
  const areaD =
    points.length > 1
      ? `${pathD} L ${points[points.length - 1]!.x.toFixed(1)} ${String(PAD_T + plotH)} L ${points[0]!.x.toFixed(1)} ${String(PAD_T + plotH)} Z`
      : ''

  const yTicks = [yMin, (yMin + yMax) / 2, yMax]
  const xLabels =
    data.length <= 7
      ? data.map((d) => d.date.slice(5))
      : data.map((d, i) => {
          if (i === 0 || i === data.length - 1 || i % Math.ceil(data.length / 5) === 0) return d.date.slice(5)
          return ''
        })

  return (
    <div role="img" aria-label={ariaLabel ?? `${metricLabel} time series with ${data.length} points`} className="space-y-2">
      <div className="overflow-x-auto border border-enterprise-border bg-enterprise-surface shadow-none">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-[220px] w-full min-w-[420px]"
          role="presentation"
          aria-hidden="true"
          preserveAspectRatio="xMidYMid meet"
        >
          {/* gridlines */}
          {yTicks.map((t, idx) => {
            const y = yScale(t)
            return (
              <line
                key={idx}
                x1={PAD_L}
                x2={W - PAD_R}
                y1={y}
                y2={y}
                stroke="#222225"
                strokeWidth={1}
                strokeDasharray={idx === 1 ? '4 4' : undefined}
                opacity={0.9}
              />
            )
          })}
          {/* axes baseline */}
          <line x1={PAD_L} x2={W - PAD_R} y1={PAD_T + plotH} y2={PAD_T + plotH} stroke="#222225" strokeWidth={1} />
          <line x1={PAD_L} x2={PAD_L} y1={PAD_T} y2={PAD_T + plotH} stroke="#222225" strokeWidth={1} />

          {/* y labels */}
          {yTicks.map((t, idx) => (
            <text
              key={idx}
              x={PAD_L - 8}
              y={yScale(t) + 4}
              textAnchor="end"
              fontSize={12}
              fill="#A1A1AA"
              fontFamily="JetBrains Mono, monospace"
            >
              {fmt(t)}
            </text>
          ))}

          {/* area fill */}
          {areaD ? <path d={areaD} fill={color} opacity={0.12} /> : null}

          {/* line */}
          {points.length === 1 ? null : <path d={pathD} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}

          {/* dots */}
          {points.map((p, i) => (
            <g key={i}>
              <circle cx={p.x} cy={p.y} r={data.length === 1 ? 6 : 3.5} fill={color} stroke="#111113" strokeWidth={2} />
              {/* value label for single point */}
              {data.length === 1 ? (
                <text x={p.x} y={p.y - 14} textAnchor="middle" fontSize={12} fill="#FAFAFA" fontFamily="JetBrains Mono, monospace" fontWeight={600}>
                  {fmt(p.d.value)}
                </text>
              ) : null}
            </g>
          ))}

          {/* x labels */}
          {data.map((_, i) => {
            const label = xLabels[i]
            if (!label) return null
            return (
              <text
                key={i}
                x={xAt(i)}
                y={H - 10}
                textAnchor="middle"
                fontSize={12}
                fill="#A1A1AA"
                fontFamily="JetBrains Mono, monospace"
              >
                {label}
              </text>
            )
          })}
        </svg>
      </div>

      {/* visible summary mono axes */}
      <p className="font-mono text-sm tabular-nums tracking-wide text-enterprise-muted" aria-hidden="true">
        {metricLabel}: {data.length} day{data.length > 1 ? 's' : ''} · {fmt(values[0]!)} → {fmt(values[values.length - 1]!)}
        {values.length > 1 && values[0] !== values[values.length - 1] ? (
          <span> ({values[values.length - 1]! > values[0]! ? '↑' : '↓'} {fmt(Math.abs(values[values.length - 1]! - values[0]!))})</span>
        ) : null}
      </p>

      {/* screen reader table */}
      <table className="sr-only">
        <caption>
          {metricLabel} — daily values, {data.length} entries
        </caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">{metricLabel}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((p) => (
            <tr key={p.date}>
              <th scope="row">{p.date}</th>
              <td>{fmt(p.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sr-only">{summaryText}</p>
    </div>
  )
}
