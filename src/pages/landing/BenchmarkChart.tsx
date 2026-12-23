import { motion } from 'motion/react'
import { useHeadReveal } from './chrome'
import { RollingNumber, SPRING_FLUID } from './fx/primitives'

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
  const { ref, inView } = useHeadReveal()

  return (
    <div ref={ref} role="img" aria-label={chartAria} className="space-y-5">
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
          const deltaVal = metric.tuned - metric.base
          const delay = idx * 0.08

          return (
            <div
              key={idx}
              className="group min-w-0 transition-opacity duration-fast"
            >
              <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-sans text-sm font-medium text-enterprise-text transition-colors duration-fast group-hover:text-enterprise-indigo">
                  {metric.name}
                </span>
                <div className="flex items-baseline gap-3 font-mono tabular-nums">
                  <span className="text-xs text-enterprise-subtle">
                    <RollingNumber value={metric.base} format={(n) => `${n.toFixed(1)}%`} />
                    <span className="mx-1.5 text-enterprise-dim">→</span>
                    <RollingNumber
                      value={metric.tuned}
                      format={(n) => `${n.toFixed(1)}%`}
                      className="text-sm font-semibold text-enterprise-text"
                    />
                  </span>
                  <RollingNumber
                    value={deltaVal}
                    format={(n) => `+${n.toFixed(1).replace(/\.0$/, '')} pp`}
                    className="text-sm font-semibold text-enterprise-success"
                  />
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

                  <motion.div
                    initial={false}
                    animate={{ width: inView ? `${basePct}%` : '0%' }}
                    transition={{ ...SPRING_FLUID, delay }}
                    className="absolute left-0 h-[2px] bg-enterprise-dim/75"
                  />

                  <motion.div
                    initial={false}
                    animate={{
                      left: inView ? `${basePct}%` : '0%',
                      width: inView ? `${liftPct}%` : '0%',
                    }}
                    transition={{ ...SPRING_FLUID, delay: delay + 0.04 }}
                    className="ldg-bar-indigo ldg-bar-sheen absolute h-1.5 rounded-none transition-[filter] duration-fast group-hover:brightness-110"
                  />

                  <motion.span
                    initial={false}
                    animate={{ left: inView ? `${basePct}%` : '0%', opacity: inView ? 1 : 0 }}
                    transition={{ ...SPRING_FLUID, delay }}
                    className="absolute h-2.5 w-2.5 -translate-x-1/2 rounded-none border-[1.5px] border-enterprise-muted bg-enterprise-bg"
                  />

                  <motion.span
                    initial={false}
                    animate={{ left: inView ? `${tunedPct}%` : '0%', opacity: inView ? 1 : 0 }}
                    transition={{ ...SPRING_FLUID, delay: delay + 0.06 }}
                    className="pointer-events-none absolute flex h-4 w-4 -translate-x-1/2 items-center justify-center"
                  >
                    <span className="ldg-breathe h-full w-full rounded-none bg-enterprise-indigo/25" />
                  </motion.span>
                  <motion.span
                    initial={false}
                    animate={{ left: inView ? `${tunedPct}%` : '0%', opacity: inView ? 1 : 0 }}
                    transition={{ ...SPRING_FLUID, delay: delay + 0.06 }}
                    className="absolute h-2.5 w-2.5 -translate-x-1/2 rounded-none border-[1.5px] border-enterprise-text bg-enterprise-indigo transition-transform duration-fast group-hover:scale-125 motion-reduce:transform-none"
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
