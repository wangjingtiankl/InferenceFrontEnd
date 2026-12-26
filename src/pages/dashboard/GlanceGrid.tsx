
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
  const balanceTotalCredit = (balanceEntriesQ.data ?? [])
    .filter((e) => e.direction === 'credit' && e.kind !== 'grant')
    .reduce((s, e) => s + e.amountCents, 0)
  const balanceCents = balanceQ.data?.balance?.balanceCents ?? 0
  const balanceUsedCents = Math.max(0, balanceTotalCredit - balanceCents)

  const isInitialLoading = deployments.isLoading || limitsQ.isLoading || balanceQ.isLoading
  const visible =
    isInitialLoading || hasDeps || hasJobs || limitsQ.data || limitsQ.isError || deployments.isError || !!balanceQ.data?.balance || balanceQ.isError
  if (!visible) return null

  return (
    <BlueprintGrid cols={2} className="gap-px bg-enterprise-border border-0 border-b border-enterprise-border">
      <BlueprintGridCell className="bg-enterprise-surface p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-section text-enterprise-text">
            {t('dashboard.glance.deployments', { defaultValue: '部署状态' })}
          </h2>
          <Link
            to="/deployments"
            className="inline-flex min-h-7 items-center text-xs font-medium text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
          >
            {t('dashboard.glance.viewAll', { defaultValue: '查看全部' })} <span aria-hidden="true">→</span>
          </Link>
        </div>
        {deployments.isLoading ? (
          <div className="mt-3 space-y-2" aria-busy="true">
            <div className="h-4 w-2/3 animate-pulse bg-enterprise-raised" />
            <div className="h-4 w-1/2 animate-pulse bg-enterprise-raised" />
          </div>
        ) : deployments.isError ? (
          <div className="mt-3">{errorChip(t, deployments.error, () => void deployments.refetch())}</div>
        ) : hasDeps ? (
          <ul className="mt-1 divide-y divide-enterprise-border">
            {deploymentsList.slice(0, 5).map((d) => {
              const view = toDeploymentView(d)
              const h = humanStateLabel(d.state, { t, domain: 'deployment' })
              const rel = formatRelativeTimeLocale(d.createdAt, locale)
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
                    <span className="shrink-0 whitespace-nowrap text-xs text-enterprise-muted">{h.label}</span>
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
          <h2 className="text-section text-enterprise-text">
            {t('dashboard.glance.usage', { defaultValue: '额度与余额' })}
          </h2>
          <Link
            to="/billing"
            className="inline-flex min-h-7 items-center text-xs font-medium text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
          >
            {t('dashboard.billing.viewBilling', { defaultValue: '查看账单' })} <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="mt-2 space-y-2">
          {limitsQ.isLoading && balanceQ.isLoading ? (
            <div className="space-y-2 py-2" aria-busy="true">
              <div className="h-4 w-2/3 animate-pulse bg-enterprise-raised" />
              <div className="h-4 w-1/2 animate-pulse bg-enterprise-raised" />
            </div>
          ) : (
            <>
              {limitsQ.data ? (
                <UsageMeter
                  label={t('dashboard.glance.meters.concurrency', { defaultValue: '训练并发' })}
                  used={limitsQ.data.concurrency.running}
                  limit={limitsQ.data.concurrency.limit}
                  hint={t('dashboard.glance.meters.concurrencyHint', { defaultValue: '单组织同时在跑的训练任务数上限' })}
                />
              ) : limitsQ.isError ? (
                errorChip(t, limitsQ.error, () => void limitsQ.refetch())
              ) : null}
              {balanceQ.data?.balance ? (
                <>
                  <UsageMeter
                    label={t('dashboard.glance.meters.balanceAvailable', { defaultValue: '可用余额' })}
                    used={balanceCents}
                    limit={null}
                    format={(cents) => formatPrice(cents / 100, { locale })}
                  />
                  {balanceTotalCredit > 0 ? (
                    <UsageMeter
                      label={t('dashboard.glance.meters.balanceUsed', { defaultValue: '已消耗额度' })}
                      used={balanceUsedCents}
                      limit={balanceTotalCredit}
                      format={(cents) => formatPrice(cents / 100, { locale })}
                      hint={t('dashboard.glance.meters.balanceUsedHint', { defaultValue: '已消耗 / 累计充值' })}
                    />
                  ) : null}
                </>
              ) : balanceQ.isError ? (
                errorChip(t, balanceQ.error, () => void balanceQ.refetch())
              ) : null}
            </>
          )}
        </div>
      </BlueprintGridCell>
    </BlueprintGrid>
  )
}
