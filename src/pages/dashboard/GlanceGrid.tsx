// 一览 — 左=部署实时状态，右=本月用量+计量条（参照 Vercel overview 的
// Usage+Projects 双栏）。从 Dashboard.tsx 拆出（#37）。

import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, humanStateLabel, stateColorHex } from '@/components/ui/badge'
import { formatDeclaredSpec, isLegacyPackage, readDeclaredSpec } from '@/lib/declaredSpec'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { formatCount, formatPrice } from '@/lib/format'
import { formatRelativeTimeLocale, shortId } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import type { fetchDeployments } from '@/lib/resources/deployments'
import type { fetchInferenceUsage, fetchTrainingUsage } from '@/lib/resources/billing'
import type { fetchTrainingLimits } from '@/lib/resources/training'
import type { fetchBalance, fetchBalanceEntries } from '@/lib/resources/contracts'
import { errorChip, loadingBadge } from './status'
import { UsageMeter } from './cards'

type Q<T> = { data?: T; isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }

export function GlanceGrid({
  deployments,
  billing,
  trainingBilling,
  limitsQ,
  balanceQ,
  balanceEntriesQ,
  hasJobs,
}: {
  deployments: Q<Awaited<ReturnType<typeof fetchDeployments>>>
  billing: Q<Awaited<ReturnType<typeof fetchInferenceUsage>>>
  trainingBilling: Q<Awaited<ReturnType<typeof fetchTrainingUsage>>>
  limitsQ: Q<Awaited<ReturnType<typeof fetchTrainingLimits>>>
  balanceQ: Q<Awaited<ReturnType<typeof fetchBalance>> | null>
  balanceEntriesQ: Q<Awaited<ReturnType<typeof fetchBalanceEntries>>>
  hasJobs: boolean
}) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const deploymentsList = deployments.data?.deployments ?? []
  const hasDeps = deploymentsList.length > 0
  const monthlyGpuSeconds = billing.data?.usage.value
  const monthlyTrainingSeconds = trainingBilling.data?.usage.value
  // 用量单位只从 locale 键取一次（GPU·秒 / GPU·s）—— 数值后面不再拼字面量单位。
  const gpuSecondsUnit = t('common.labels.gpuSeconds')
  // 合约余额条：总额 = credit 分录之和，used = 总额 − 剩余
  const balanceTotalCredit = (balanceEntriesQ.data ?? [])
    .filter((e) => e.direction === 'credit')
    .reduce((s, e) => s + e.amountCents, 0)
  const balanceUsedCents = Math.max(0, balanceTotalCredit - (balanceQ.data?.balanceCents ?? 0))

  // org 一旦有活动数据、真实用量或任一数据源报错就置顶。用量>0 时即便部署/任务已清空
  // 也要渲染 —— 本月 GPU·s 只在这里出现一次（底部条已删）。错误位也开门：limits/账单
  // 失败时面板不能整体缺席，否则账单入口和重试无处可点。
  const visible =
    hasDeps || hasJobs || limitsQ.data || limitsQ.isError || deployments.isError || billing.isError ||
    trainingBilling.isError || (monthlyGpuSeconds ?? 0) > 0 || (monthlyTrainingSeconds ?? 0) > 0
  if (!visible) return null

  return (
    <BlueprintGrid cols={2} className="gap-px bg-enterprise-border border-0 border-b border-enterprise-border">
      <BlueprintGridCell className="bg-enterprise-surface p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-section text-enterprise-text">
            {t('dashboard.glance.deployments', { defaultValue: '部署状态' })}
          </h3>
          <Link
            to="/deployments"
            className="inline-flex min-h-7 items-center text-xs font-medium text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
          >
            {t('dashboard.glance.viewAll', { defaultValue: '查看全部' })} <span aria-hidden="true">→</span>
          </Link>
        </div>
        {deployments.isError ? (
          <div className="mt-3">{errorChip(t, deployments.error, () => void deployments.refetch())}</div>
        ) : hasDeps ? (
          <ul className="mt-1 divide-y divide-enterprise-border">
            {deploymentsList.slice(0, 5).map((d) => {
              const dr = d as unknown as Record<string, unknown>
              const s = String(dr.state ?? 'unknown')
              const h = humanStateLabel(s, { t, domain: 'deployment' })
              const rel = formatRelativeTimeLocale(dr.createdAt, locale)
              // ADR-0052: the glance shows the PROMISE, never the machine. A
              // package bought before the promise contract has none — it is
              // labelled 历史包 instead of getting an invented promise.
              const spec = readDeclaredSpec(d)
              const legacy = isLegacyPackage(d)
              return (
                <li key={String(dr.id)}>
                  <Link
                    to={`/deployments/${String(dr.id)}`}
                    className="group flex items-center gap-2.5 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: stateColorHex(s) }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate font-mono text-sm text-enterprise-text group-hover:text-enterprise-indigo">
                      {String(dr.name ?? shortId(String(dr.id ?? '')))}
                    </span>
                    <span className="shrink-0 text-xs text-enterprise-muted">{h.label}</span>
                    {spec ? (
                      <span className="hidden shrink-0 font-mono text-xs text-enterprise-subtle sm:inline">{formatDeclaredSpec(spec)}</span>
                    ) : legacy ? (
                      <Badge variant="secondary" className="shrink-0 text-xs">{t('deployments.legacyPackage')}</Badge>
                    ) : null}
                    <span className="shrink-0 font-mono text-xs text-enterprise-subtle" title={rel.title}>{rel.label}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="mt-3 text-xs leading-5 text-enterprise-muted">
            {t('dashboard.glance.noDeployments', { defaultValue: '暂无部署' })}
          </p>
        )}
      </BlueprintGridCell>
      <BlueprintGridCell className="bg-enterprise-surface p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-section text-enterprise-text">
            {t('dashboard.glance.usage', { defaultValue: '本月用量' })}
          </h3>
          <Link
            to="/billing"
            className="inline-flex min-h-7 items-center text-xs font-medium text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
          >
            {t('dashboard.billing.viewBilling', { defaultValue: '查看账单' })} <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="mt-2 space-y-2">
          {billing.isError ? (
            errorChip(t, billing.error, () => void billing.refetch())
          ) : (
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs text-enterprise-muted">{t('dashboard.glance.inference', { defaultValue: '推理' })}</span>
              <span className="font-mono text-sm font-semibold tabular-nums text-enterprise-text">
                {billing.isLoading ? loadingBadge(t) : `${formatCount(Math.round(monthlyGpuSeconds ?? 0), locale)} ${gpuSecondsUnit}`}
              </span>
            </div>
          )}
          {trainingBilling.isError ? (
            errorChip(t, trainingBilling.error, () => void trainingBilling.refetch())
          ) : (
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs text-enterprise-muted">{t('dashboard.glance.training', { defaultValue: '训练' })}</span>
              <span className="font-mono text-sm font-semibold tabular-nums text-enterprise-text">
                {trainingBilling.isLoading ? loadingBadge(t) : `${formatCount(Math.round(monthlyTrainingSeconds ?? 0), locale)} ${gpuSecondsUnit}`}
              </span>
            </div>
          )}
          {limitsQ.data ? (
            <>
              <div className="!mt-3 h-px bg-enterprise-border" aria-hidden="true" />
              <UsageMeter
                label={t('dashboard.glance.meters.concurrency', { defaultValue: '训练并发' })}
                used={limitsQ.data.concurrency.running}
                limit={limitsQ.data.concurrency.limit}
                hint={t('dashboard.glance.meters.concurrencyHint', { defaultValue: '单组织同时在跑的训练任务数上限' })}
              />
              {balanceQ.data && balanceTotalCredit > 0 ? (
                <UsageMeter
                  label={t('dashboard.glance.meters.balance', { defaultValue: '合约余额' })}
                  used={balanceUsedCents}
                  limit={balanceTotalCredit}
                  format={(cents) => formatPrice(cents / 100, { locale })}
                  hint={t('dashboard.glance.meters.balanceHint', { defaultValue: '预付池已消耗 / 累计充值' })}
                />
              ) : null}
            </>
          ) : limitsQ.isError ? (
            // 计量条失败不能只静默缺席 —— 与本页其他错误行同款 errorChip + retry
            errorChip(t, limitsQ.error, () => void limitsQ.refetch())
          ) : null}
        </div>
      </BlueprintGridCell>
    </BlueprintGrid>
  )
}
