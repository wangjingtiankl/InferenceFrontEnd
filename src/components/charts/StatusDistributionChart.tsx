import { PieChart, Activity } from '@/components/ui/icon'
import { stateBadge, stateColorHex, humanStateLabel, type StateDomain } from '@/components/ui/badge'
import { useTranslation } from 'react-i18next'

type DistItem = { label: string; count: number }

type StatusDistributionChartProps = {
  title?: string
  data: DistItem[]
  emptyText?: string
  ariaLabel?: string
  color?: string
  getColor?: (label: string) => string
  // 状态域 — 人话标签按域分词（deployment/training），未传时回退原始 label
  stateDomain?: StateDomain
}

function totalCount(items: DistItem[]): number {
  let sum = 0
  for (const it of items) sum += it.count
  return sum
}

function barColorFor(label: string): string {
  const variant = stateBadge(label)
  // Unknown labels fallback to indigo (info) rather than muted gray, preserving prior semantics
  if (variant === 'secondary') return 'rgb(var(--enterprise-indigo-solid))'
  return stateColorHex(label)
}

export function StatusDistributionChart({
  title,
  data,
  emptyText,
  ariaLabel,
  color,
  getColor,
  stateDomain,
}: StatusDistributionChartProps) {
  const { t } = useTranslation()
  const total = totalCount(data)
  const sorted = [...data].sort((a, b) => b.count - a.count)
  const resolvedTitle = title ?? t('observability.chart.defaultTitle')
  const labelFor = (label: string) => humanStateLabel(label, { t, domain: stateDomain }).label
  const summaryText =
    total === 0
      ? `${resolvedTitle}: ${t('observability.chart.noData')}`
      : `${resolvedTitle}: ${sorted.map((d) => `${labelFor(d.label)} ${d.count} (${((d.count / total) * 100).toFixed(0)}%)`).join(', ')}`

  if (total === 0 || data.length === 0) {
    return (
      <div role="img" aria-label={ariaLabel ?? t('observability.chart.ariaEmpty', { title: resolvedTitle })}>
        <div className="flex min-h-[180px] flex-col items-center justify-center border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center shadow-none">
          <PieChart className="h-6 w-6 text-enterprise-muted" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-enterprise-text">{emptyText ?? t('observability.chart.noData')}</p>
          <p className="mt-1 text-xs leading-5 text-enterprise-muted">{t('observability.chart.emptyHint')}</p>
        </div>
        <table className="sr-only">
          <caption>{t('observability.chart.ariaEmpty', { title: resolvedTitle })}</caption>
          <thead>
            <tr>
              <th>{t('observability.chart.state')}</th>
              <th>{t('observability.chart.count')}</th>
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

  return (
    <div role="img" aria-label={ariaLabel ?? t('observability.chart.ariaWith', { title: resolvedTitle, count: data.length })} className="space-y-3">
      {title ? (
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-enterprise-muted" aria-hidden="true" />
          <h4 className="text-xs font-medium tabular-nums tracking-wide text-enterprise-text">{title}</h4>
          <span className="font-mono text-xs tabular-nums tracking-wide text-enterprise-muted">{t('common.total', { count: total })}</span>
        </div>
      ) : null}

      <div className="space-y-2 border border-enterprise-border bg-enterprise-surface p-4 shadow-none">
        {sorted.map((item) => {
          const pct = total > 0 ? (item.count / total) * 100 : 0
          const barColor = getColor ? getColor(item.label) : (color ?? barColorFor(item.label))
          return (
            <div key={item.label} className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium tabular-nums tracking-wide text-enterprise-text">{labelFor(item.label)}</span>
                <span className="font-mono text-xs tabular-nums tracking-wide text-enterprise-muted">
                  {item.count} · {pct.toFixed(pct >= 10 ? 0 : 1)}%
                </span>
              </div>
              {/* 条长按总量占比归一 — 67% 即填 67% 轨道，不按最大值拉伸 */}
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-enterprise-border" aria-hidden="true">
                <div
                  className="h-full rounded-full motion-transition"
                  style={{
                    width: `${pct}%`,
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
        {t('observability.chart.bottom', { statuses: sorted.length, label: labelFor(sorted[0]!.label), count: sorted[0]!.count })}
      </p>

      <table className="sr-only">
        <caption>
          {t('observability.chart.caption', { title: resolvedTitle, total, statuses: sorted.length })}
        </caption>
        <thead>
          <tr>
            <th scope="col">{t('observability.chart.state')}</th>
            <th scope="col">{t('observability.chart.count')}</th>
            <th scope="col">{t('observability.chart.share')}</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((d) => (
            <tr key={d.label}>
              <th scope="row">{labelFor(d.label)}</th>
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
  const { t } = useTranslation()
  const hasAny = deployments.length > 0 || trainings.length > 0
  if (!hasAny) {
    return (
      <StatusDistributionChart
        title={t('observability.chart.defaultTitle')}
        data={[]}
        emptyText={t('observability.noDeploymentsOrJobs')}
        ariaLabel={t('observability.chart.ariaEmpty', { title: t('observability.chart.defaultTitle') })}
      />
    )
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <StatusDistributionChart
        title={t('observability.deploymentsTitle')}
        data={deployments}
        emptyText={t('observability.noDeploymentsYet')}
        ariaLabel={t('observability.deploymentsStates', { count: deployments.length })}
        color="rgb(var(--enterprise-indigo-solid))"
        stateDomain="deployment"
      />
      <StatusDistributionChart
        title={t('observability.trainingJobsTitle')}
        data={trainings}
        emptyText={t('observability.noTrainingJobsYet')}
        ariaLabel={t('observability.trainingStates', { count: trainings.length })}
        color="rgb(var(--enterprise-success-solid))"
        stateDomain="training"
      />
    </div>
  )
}
