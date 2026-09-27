// UsageMeter — Vercel-style quota row: label + mini bar + `used / limit`.
// Neutral fill until it matters: >=warnAt (default 0.8) → warning, >=1 → danger.
// `limit: null` renders the number pair without a bar (no-cap metrics).
import { cn } from '@/lib/utils'

export function UsageMeter({
  label,
  used,
  limit,
  format = (n: number) => String(n),
  warnAt = 0.8,
  hint,
  className,
}: {
  label: string
  used: number
  limit: number | null
  format?: (n: number) => string
  warnAt?: number
  hint?: string
  className?: string
}) {
  const ratio = limit && limit > 0 ? Math.min(1, used / limit) : 0
  const fill =
    limit && ratio >= 1
      ? 'bg-enterprise-danger'
      : limit && ratio >= warnAt
        ? 'bg-enterprise-warning'
        : 'bg-enterprise-text'
  return (
    <div className={cn('space-y-1.5', className)} title={hint}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="truncate text-xs font-medium tracking-tight text-enterprise-muted">{label}</span>
        <span className="shrink-0 font-mono text-xs tabular-nums text-enterprise-text">
          {format(used)}
          {limit != null ? <span className="text-enterprise-subtle"> / {format(limit)}</span> : null}
        </span>
      </div>
      {limit != null ? (
        <div
          role="progressbar"
          aria-valuenow={used}
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-label={label}
          className="h-1 w-full bg-enterprise-border"
        >
          <div
            className={cn('h-full w-full origin-left motion-safe:transition-transform motion-safe:duration-slow', fill)}
            style={{ transform: `scaleX(${ratio})` }}
          />
        </div>
      ) : null}
    </div>
  )
}
