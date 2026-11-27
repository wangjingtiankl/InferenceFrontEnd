// 一览 — 左=部署实时状态，右=本月用量+计量条（参照 Vercel overview 的
// Usage+Projects 双栏）。从 Dashboard.tsx 拆出（#37）。

import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, humanStateLabel, stateColorHex } from '@/components/ui/badge'
import { formatDeclaredSpec } from '@/lib/declaredSpec'
import { toDeploymentView } from '@/lib/deploymentView'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { formatPrice } from '@/lib/format'
import { formatRelativeTimeLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import type { fetchDeployments } from '@/lib/resources/deployments'
import type { fetchTrainingLimits } from '@/lib/resources/training'
import type { fetchBalance, fetchBalanceEntries } from '@/lib/resources/contracts'
import { errorChip } from './status'
import { UsageMeter } from './cards'

type Q<T> = { data?: T; isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }

export function GlanceGrid({
  deployments,
  limitsQ,
  balanceQ,
  balanceEntriesQ,
  hasJobs,
}: {
  deployments: Q<Awaited<ReturnType<typeof fetchDeployments>>>
  limitsQ: Q<Awaited<ReturnType<typeof fetchTrainingLimits>>>
  balanceQ: Q<Awaited<ReturnType<typeof fetchBalance>>>
  balanceEntriesQ: Q<Awaited<ReturnType<typeof fetchBalanceEntries>>>
  hasJobs: boolean
}) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const deploymentsList = deployments.data?.deployments ?? []
  const hasDeps = deploymentsList.length > 0
  // 额度条：总额 = **付费** credit 分录之和，已消耗 = 总额 − 剩余。赠款是另一本账
  // （ADR-0037 决策 6：`grantCents` 另行下发、先于付费池抵扣、不进 balanceCents），
  // 所以 kind:'grant' 的 credit 行不能进这个分母 —— 否则付费池分文未动，条也能顶到
  // 100%（gh #77）。余额自己是另一个数，单独一行渲染在条之前。
  const balanceTotalCredit = (balanceEntriesQ.data ?? [])
    .filter((e) => e.direction === 'credit' && e.kind !== 'grant')
    .reduce((s, e) => s + e.amountCents, 0)
  const balanceCents = balanceQ.data?.balance?.balanceCents ?? 0
  const balanceUsedCents = Math.max(0, balanceTotalCredit - balanceCents)

  // org 一旦有活动数据或任一数据源报错就置顶 —— 即便部署/任务已清空也要渲染，
  // 面板缺席会让限额/余额的入口和重试无处可点。
  const visible =
    hasDeps || hasJobs || limitsQ.data || limitsQ.isError || deployments.isError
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
              const view = toDeploymentView(d)
              const h = humanStateLabel(d.state, { t, domain: 'deployment' })
              const rel = formatRelativeTimeLocale(d.createdAt, locale)
              // ADR-0052: the glance shows the PROMISE, never the machine. A
              // package bought before the promise contract has none — it is
              // labelled 历史包 instead of getting an invented promise.
              return (
                <li key={d.id}>
                  <Link
                    to={`/deployments/${d.id}`}
                    className="group flex items-center gap-2.5 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: stateColorHex(d.state) }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate font-mono text-sm text-enterprise-text group-hover:text-enterprise-indigo">
                      {d.name}
                    </span>
                    <span className="shrink-0 text-xs text-enterprise-muted">{h.label}</span>
                    {view.kind === 'reserved' && view.promise ? (
                      <span className="hidden shrink-0 font-mono text-xs text-enterprise-subtle sm:inline">{formatDeclaredSpec(view.promise)}</span>
                    ) : view.kind === 'reserved' && view.legacy ? (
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
            {t('dashboard.glance.usage', { defaultValue: '额度与余额' })}
          </h3>
          <Link
            to="/billing"
            className="inline-flex min-h-7 items-center text-xs font-medium text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
          >
            {t('dashboard.billing.viewBilling', { defaultValue: '查看账单' })} <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="mt-2 space-y-2">
          {limitsQ.data ? (
            <>
              <div className="!mt-3 h-px bg-enterprise-border" aria-hidden="true" />
              <UsageMeter
                label={t('dashboard.glance.meters.concurrency', { defaultValue: '训练并发' })}
                used={limitsQ.data.concurrency.running}
                limit={limitsQ.data.concurrency.limit}
                hint={t('dashboard.glance.meters.concurrencyHint', { defaultValue: '单组织同时在跑的训练任务数上限' })}
              />
              {balanceQ.data?.balance && balanceTotalCredit > 0 ? (
                <>
                  {/* 剩余先读（gh #77）：这块此前只有消耗进度，屏幕上一个余额都读不到，
                      而「可用余额」与 /billing 的 `billing.wallet.balanceLabel` 同名同数
                      —— 一个数在两个页面上不该有两个名字。无 limit ⇒ 无条。 */}
                  <UsageMeter
                    label={t('dashboard.glance.meters.balanceAvailable', { defaultValue: '可用余额' })}
                    used={balanceCents}
                    limit={null}
                    format={(cents) => formatPrice(cents / 100, { locale })}
                  />
                  <UsageMeter
                    label={t('dashboard.glance.meters.balanceUsed', { defaultValue: '已消耗额度' })}
                    used={balanceUsedCents}
                    limit={balanceTotalCredit}
                    format={(cents) => formatPrice(cents / 100, { locale })}
                    hint={t('dashboard.glance.meters.balanceUsedHint', { defaultValue: '已消耗 / 累计充值' })}
                  />
                </>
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
