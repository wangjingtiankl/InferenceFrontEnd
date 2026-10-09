// 步骤卡件族 — CapabilityCard（六步工作流卡壳）/ UsageMeter（配额计量条）/
// TuningIncrementCard（调优增量滚动卡）。从 Dashboard.tsx 拆出（#37）。

import * as React from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { useCountUp } from '@/lib/use-count-up'

// 六步工作流 CTA 同一层级 —— 并列步骤统一 secondary 描边风格，不再混用实心/幽灵/虚线
export const stepCtaClass =
  'inline-flex min-h-9 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-sm font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg'

function monthRangeIso(now: Date): { start: string; end: string; label: string } {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0)).toISOString()
  const end = now.toISOString()
  const label = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`
  return { start, end, label }
}

export function CapabilityCard({
  index,
  title,
  desc,
  status,
  hint,
  children,
  action,
  example,
  dashedAfter,
}: {
  index: string
  title: string
  desc: string
  status?: React.ReactNode
  hint?: string
  children?: React.ReactNode
  action?: React.ReactNode
  example?: string
  dashedAfter?: boolean
}) {
  return (
    <BlueprintGridCell className="relative bg-enterprise-surface p-6 flex flex-col min-h-[200px] motion-reduce:transition-none">
      <div className="flex items-center gap-2">
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-bg font-mono text-xs font-bold text-enterprise-text">
          {index}
        </span>
        <h3 className="text-sm font-semibold tracking-tight text-enterprise-text">{title}</h3>
      </div>
      {/* desc 归一化为两行槽位 —— 各卡描述行数不同不再带歪徽章/统计行落点 */}
      <p className="mt-1 min-h-10 text-xs leading-5 text-enterprise-muted">{desc}</p>
      {hint ? <p className="mt-1 text-xs leading-4 text-enterprise-subtle">{hint}</p> : null}
      {/* 固定行槽：标题/描述/状态区/按钮四行对齐 — 状态区占位避免卡片间参差 */}
      <div className="mt-4 flex-1 space-y-3">
        {status ? (
          <div className="flex min-h-[28px] flex-wrap items-center gap-2">{status}</div>
        ) : (
          <div className="min-h-[28px]" aria-hidden="true" />
        )}
        {children}
      </div>
      {action ? <div className="mt-auto pt-4">{action}</div> : null}
      {example ? <p className="mt-3 text-xs leading-4 text-enterprise-subtle">{example}</p> : null}
      {dashedAfter ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-1/2 hidden h-px w-4 translate-x-1/2 border-t border-dashed border-enterprise-border lg:block"
        />
      ) : null}
    </BlueprintGridCell>
  )
}

export type TuningMetrics = {
  before?: number
  after?: number
  lossBefore?: number
  lossAfter?: number
  hasAcc: boolean
  hasLoss: boolean
}

// UsageMeter — label + mini bar + `used / limit` quota row. Neutral fill until
// it matters: >=0.8 → warning, >=1 → danger. `limit: null` → numbers only.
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

// 调优增量卡 — 数字滚动 hook 必须住在自己的组件里：Dashboard 主体在 activeOrgId
// 早退 return 之后不能再挂 hook（rules of hooks）。before 保持静态，只有 after 与
// delta 滚动；两者同一条 easeOutCubic 曲线，动画任意时刻互相自洽。
export function TuningIncrementCard({ jobId, metrics }: { jobId?: unknown; metrics: TuningMetrics | null }) {
  const { t } = useTranslation()
  const afterPct = useCountUp(metrics?.hasAcc ? Math.round((metrics.after ?? 0) * 100) : 0)
  const deltaPct = useCountUp(metrics?.hasAcc ? Math.round(((metrics.after ?? 0) - (metrics.before ?? 0)) * 100) : 0)
  return (
    <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
      <BlueprintGridCell className="bg-enterprise-surface p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold tracking-tight text-enterprise-text">{t('dashboard.increment.title', { defaultValue: '调优效果增量' })}</h3>
          <Badge variant="success" className="font-mono text-xs">{t('dashboard.increment.completed', { defaultValue: '已完成' })}</Badge>
        </div>
        <p className="mt-1 text-xs leading-5 text-enterprise-muted">
          {t('dashboard.increment.basedOn', { defaultValue: '基于最新已完成任务' })}{' '}
          {jobId != null && String(jobId) !== '' ? (
            <Link
              to={`/training/${String(jobId)}`}
              title={String(jobId)}
              className="break-all font-mono font-medium text-enterprise-text underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {String(jobId)}
            </Link>
          ) : null}
        </p>
        {metrics?.hasAcc ? (
          <div className="mt-4 flex flex-wrap items-center gap-3 font-mono text-sm">
            <span className="inline-flex items-center gap-2 rounded-full border border-enterprise-border bg-enterprise-bg px-3 py-1.5">
              <span className="text-enterprise-muted">
                <span className="font-sans">{t('dashboard.increment.before', { defaultValue: '调优前' })}</span> {Math.round((metrics.before ?? 0) * 100)}%
              </span>
              <span className="text-enterprise-subtle">→</span>
              <span className="font-semibold text-enterprise-text">
                <span className="font-sans">{t('dashboard.increment.after', { defaultValue: '调优后' })}</span> {afterPct}%
              </span>
              <span className="rounded-full bg-enterprise-success px-1.5 py-0.5 text-xs font-bold text-white">
                {t('dashboard.increment.delta', { defaultValue: '+{{n}}%', n: deltaPct })}
              </span>
            </span>
            {metrics.hasLoss ? (
              <span className="font-mono text-xs text-enterprise-subtle">
                {t('dashboard.increment.lossFallback', {
                  defaultValue: 'loss ↓ {{before}}→{{after}}',
                  before: String(metrics.lossBefore),
                  after: String(metrics.lossAfter),
                })}
              </span>
            ) : null}
          </div>
        ) : metrics?.hasLoss ? (
          <div className="mt-4 font-mono text-xs text-enterprise-subtle">
            {t('dashboard.increment.lossFallback', {
              defaultValue: 'loss ↓ {{before}}→{{after}}',
              before: String(metrics.lossBefore),
              after: String(metrics.lossAfter),
            })}
          </div>
        ) : (
          <p className="mt-4 text-xs leading-5 text-enterprise-muted">
            {t('dashboard.increment.noMetrics', { defaultValue: '暂无评测数据 · 完成后将展示准确率提升' })}
          </p>
        )}
      </BlueprintGridCell>
    </BlueprintGrid>
  )
}
