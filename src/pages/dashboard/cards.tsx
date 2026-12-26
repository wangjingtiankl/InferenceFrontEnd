
import * as React from 'react'
import { BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'

export const stepCtaClass =
  'inline-flex min-h-9 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-sm font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg'

export function CapabilityCard({
  index,
  title,
  desc,
  status,
  children,
  action,
  dashedAfter,
}: {
  index: string
  title: string
  desc: string
  status?: React.ReactNode
  children?: React.ReactNode
  action?: React.ReactNode
  dashedAfter?: boolean
}) {
  return (
    <BlueprintGridCell className="relative bg-enterprise-surface p-6 flex flex-col min-h-[200px] motion-reduce:transition-none">
      <div className="flex items-center gap-2">
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-bg font-mono text-xs font-bold text-enterprise-text">
          {index}
        </span>
        <h2 className="text-section text-enterprise-text">{title}</h2>
      </div>
      <p className="mt-1 min-h-10 text-xs leading-5 text-enterprise-muted">{desc}</p>
      <div className="mt-4 flex-1 space-y-3">
        {status ? (
          <div className="flex min-h-[28px] flex-wrap items-center gap-2">{status}</div>
        ) : (
          <div className="min-h-[28px]" aria-hidden="true" />
        )}
        {children}
      </div>
      {action ? <div className="mt-auto pt-4">{action}</div> : null}
      {dashedAfter ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-1/2 hidden h-px w-4 translate-x-1/2 border-t border-dashed border-enterprise-border lg:block"
        />
      ) : null}
    </BlueprintGridCell>
  )
}

export function UsageMeter({
  label,
  used,
  limit,
  format = (n: number) => String(n),
  hint,
}: {
  label: string
  used: number
  limit: number | null
  format?: (n: number) => string
  hint?: string
}) {
  const ratio = limit && limit > 0 ? Math.min(1, used / limit) : 0
  const fill = limit && ratio >= 1 ? 'bg-enterprise-danger' : limit && ratio >= 0.8 ? 'bg-enterprise-warning' : 'bg-enterprise-text'
  return (
    <div className="space-y-1.5" title={hint}>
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
            className={`h-full w-full origin-left motion-safe:transition-transform motion-safe:duration-slow ${fill}`}
            style={{ transform: `scaleX(${ratio})` }}
          />
        </div>
      ) : null}
    </div>
  )
}

