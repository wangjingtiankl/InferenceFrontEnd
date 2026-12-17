type BenchmarkMetric = {
  name: string
  base: number
  tuned: number
}

const SCALE_TICKS = Array.from({ length: 21 }, (_, idx) => idx * 5)

export function BenchmarkChart({
  metrics,
  baseLabel,
  tunedLabel,
  chartAria,
}: {
  metrics: ReadonlyArray<BenchmarkMetric>
  baseLabel: string
  tunedLabel: string
  chartAria: string
}) {
  return (
    <div role="img" aria-label={chartAria} className="space-y-5">
      <div className="flex items-center justify-end gap-5 font-sans text-xs text-enterprise-subtle">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-2 w-2 rounded-none border border-enterprise-muted bg-enterprise-bg" />
          {baseLabel}
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-2 w-2 rounded-none bg-enterprise-indigo" />
          {tunedLabel}
        </span>
      </div>

      <div className="space-y-6">
        {metrics.map((metric, idx) => {
          const basePct = Math.max(0, Math.min(100, metric.base))
          const tunedPct = Math.max(basePct, Math.min(100, metric.tuned))
          const liftPct = Math.max(0.5, tunedPct - basePct)
          const delta = (metric.tuned - metric.base).toFixed(1).replace(/\.0$/, '')

          return (
            <div key={idx} className="min-w-0">
              <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-sans text-sm font-medium text-enterprise-text">
                  {metric.name}
                </span>
                <div className="flex items-baseline gap-3 font-mono tabular-nums">
                  <span className="text-xs text-enterprise-subtle">
                    {`${metric.base.toFixed(1)}%`}
                    <span className="mx-1.5 text-enterprise-dim">→</span>
                    <span className="text-sm font-semibold text-enterprise-text">{`${metric.tuned.toFixed(1)}%`}</span>
                  </span>
                  <span className="text-sm font-semibold text-enterprise-success">
                    {`+${delta} pp`}
                  </span>
                </div>
              </div>

              <div className="relative px-1 pt-3.5 pb-1.5" aria-hidden="true">
                <svg
                  viewBox="-1 0 102 10"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-x-1 top-0 h-2.5 w-[calc(100%-0.5rem)]"
                >
                  {SCALE_TICKS.map((tick) => {
                    const major = tick % 25 === 0
                    return (
                      <line
                        key={tick}
                        x1={tick}
                        y1={major ? 0 : 4}
                        x2={tick}
                        y2={10}
                        vectorEffect="non-scaling-stroke"
                        stroke="var(--ldg-stroke-mid)"
                        strokeOpacity={major ? 0.6 : 0.28}
                        strokeWidth={1}
                      />
                    )
                  })}
                </svg>

                <div className="relative flex h-3 items-center">
                  <div className="h-[2px] w-full bg-enterprise-border" />

                  <div
                    style={{ width: `${basePct}%` }}
                    className="absolute left-0 h-[2px] bg-enterprise-dim/75 transition-[width] duration-base ease-out motion-reduce:transition-none"
                  />

                  <div
                    style={{ left: `${basePct}%`, width: `${liftPct}%` }}
                    className="ldg-bar-indigo ldg-bar-sheen absolute h-1.5 rounded-none transition-[left,width] duration-base ease-out motion-reduce:transition-none"
                  />

                  <span
                    style={{ left: `${basePct}%` }}
                    className="absolute h-2.5 w-2.5 -translate-x-1/2 rounded-none border-[1.5px] border-enterprise-muted bg-enterprise-bg transition-[left] duration-base ease-out motion-reduce:transition-none"
                  />

                  <span
                    style={{ left: `${tunedPct}%` }}
                    className="pointer-events-none absolute flex h-4 w-4 -translate-x-1/2 items-center justify-center transition-[left] duration-base ease-out motion-reduce:transition-none"
                  >
                    <span className="ldg-breathe h-full w-full rounded-none bg-enterprise-indigo/25" />
                  </span>
                  <span
                    style={{ left: `${tunedPct}%` }}
                    className="absolute h-2.5 w-2.5 -translate-x-1/2 rounded-none border-[1.5px] border-enterprise-text bg-enterprise-indigo transition-[left] duration-base ease-out motion-reduce:transition-none"
                  />
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
