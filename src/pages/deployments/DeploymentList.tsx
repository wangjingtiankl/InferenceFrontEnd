import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { ListSkeleton, ListEmpty, ListError } from '@/components/ui/list-row'
import { BlueprintGrid } from '@/components/blueprint/BlueprintGrid'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import { formatApiError } from '@/lib/api'
import { isDeploymentPollable } from '@/lib/states'
import { formatDeclaredSpec, isLegacyPackage, isPackageRow, readDeclaredSpec } from '@/lib/declaredSpec'
import { formatCount } from '@/lib/format'
import { formatDateTimeLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { cn } from '@/lib/utils'
import { useTranslation } from 'react-i18next'
import type { DeploymentState } from '@/types/api'
import type { DeploymentsList } from './useDeploymentsList'

type GroupFilter = 'all' | 'servable' | 'working' | 'dormant' | 'failed'

// 状态分组筛选 — 每个部署恰好落入一组（partition）：可调用=ready/idle，进行中=pollable，休眠=scaled_to_zero
const GROUP_PILLS: { key: GroupFilter; pred: (s: DeploymentState) => boolean }[] = [
  { key: 'all', pred: () => true },
  { key: 'servable', pred: (s) => s === 'ready' || s === 'idle' },
  { key: 'working', pred: (s) => isDeploymentPollable(s) },
  { key: 'dormant', pred: (s) => s === 'scaled_to_zero' },
  { key: 'failed', pred: (s) => s === 'failed' },
]

export function DeploymentList({ dl, onOpenWizard }: { dl: DeploymentsList; onOpenWizard: () => void }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { list, deployments } = dl
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('all')

  const filtered = useMemo(
    () => deployments.filter((d) => GROUP_PILLS.find((p) => p.key === groupFilter)?.pred(d.state) ?? true),
    [deployments, groupFilter],
  )

  return (
    <>
      {/* section header — title only; count + live/idle pill + aria-live live in the page header (single indicator/region) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
        <div>
          <h2 className="text-section text-enterprise-text">{t('deployments.list.title')}</h2>
          <p className="text-xs text-enterprise-muted">{t('deployments.list.desc')}</p>
        </div>
      </div>

      {/* group filter pills */}
      {deployments.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-enterprise-border bg-enterprise-bg px-4 py-3">
          <span className="text-xs text-enterprise-muted">{t('common.filter')}</span>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('deployments.list.filterAria')}>
            {GROUP_PILLS.map((p) => {
              const n = deployments.filter((d) => p.pred(d.state)).length
              const active = groupFilter === p.key
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setGroupFilter(p.key)}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex min-h-7 items-center rounded-full border px-3 py-0.5 text-xs font-medium tracking-tight motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg',
                    active
                      ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:bg-enterprise-strong'
                      : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text hover:border-enterprise-dim',
                  )}
                >
                  {t(`deployments.filter.${p.key}`)} ({formatCount(n, locale)})
                </button>
              )
            })}
          </div>
        </div>
      ) : null}

      {list.isLoading ? (
        <div className="p-4">
          <ListSkeleton count={3} />
        </div>
      ) : list.isError ? (
        <div className="p-4">
          <ListError message={formatApiError(list.error, t('deployments.error.loadDeployments'))} onRetry={() => list.refetch()} />
        </div>
      ) : deployments.length === 0 ? (
        <div className="p-4">
          <ListEmpty
            variant="empty"
            illustration="deployments"
            title={t('deployments.noDeployments')}
            description={t('deployments.noDeploymentsDesc')}
            action={
              <Button
                type="button"
                variant="outline"
                className="min-h-11 rounded-full px-5 text-sm font-medium"
                onClick={onOpenWizard}
              >
                {t('deployments.goSizing')}
              </Button>
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-4">
          <ListEmpty
            variant="filtered"
            illustration="search"
            title={t('deployments.list.noMatch')}
            onClearFilters={() => setGroupFilter('all')}
          />
        </div>
      ) : (
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border motion-list">
          {filtered.map((d, idx) => {
            const dr = d as unknown as Record<string, unknown>
            const dState = String(dr.state ?? 'unknown')
            const polling = isDeploymentPollable(d.state)
            const nameStr = String(dr.name ?? String(dr.id ?? '—'))
            const idStr = String(dr.id ?? '')
            const num = String(idx + 1).padStart(2, '0')
            const h = humanStateLabel(dState, { t, domain: 'deployment' })
            // ADR-0052: the row shows the PROMISE the tenant bought, never the
            // machine behind it. A package bought before the promise contract
            // has none — it gets the 历史包 badge, not an invented promise.
            const spec = readDeclaredSpec(d)
            const legacy = isLegacyPackage(d)
            const promise = spec
              ? formatDeclaredSpec(spec)
              : isPackageRow(d)
                ? undefined
                : t('deployments.list.meteredBilling')
            const description = [promise, polling ? t('deployments.list.polling') : undefined]
              .filter(Boolean)
              .join(' · ')
            return (
              <NumberedRow
                key={idStr || nameStr}
                num={num}
                title={nameStr}
                description={description || undefined}
                href={`/deployments/${idStr}`}
              >
                <span className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={stateBadge(dState)} className="font-mono text-xs tabular-nums" title={h.hint ? `${h.label} · ${h.hint}` : dState}>{h.label}</Badge>
                  {legacy ? <Badge variant="secondary">{t('deployments.legacyPackage')}</Badge> : null}
                  <CopyableId id={idStr} len={8} />
                  <Link
                    to={`/deployments/${idStr}`}
                    className="inline-flex h-7 items-center whitespace-nowrap rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                  >
                    {t('deployments.list.open')} <span aria-hidden="true" className="ml-1 inline-block transition-transform duration-fast motion-reduce:transition-none group-hover:translate-x-0.5">→</span>
                  </Link>
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-enterprise-muted">
                  <span className="inline-flex items-center gap-1">
                    <span className="font-sans">{t('deployments.list.version')}</span>
                    <CopyableId id={dr.versionId} />
                  </span>
                  {/* 预付端点 keepWarm，期内不缩容 —— 支配这行的是包期窗口。
                      按量行没有包期，也不再有空闲超时（#47：行里不再有机器事实）。 */}
                  {dr.billingMode === 'prepaid' && typeof dr.reservedUntil === 'string' ? (
                    <span className="font-sans">
                      {t('deployments.list.reservedWindow', { date: formatDateTimeLocale(dr.reservedUntil, locale) })}
                    </span>
                  ) : null}
                  {dr.endpointUrl ? (
                    <span className="inline-flex items-center gap-1">
                      <span className="font-sans">{t('deploymentDetail.details.endpointUrl')}</span>
                      <CopyableId value={String(dr.endpointUrl)} len={40} monoClassName="max-w-[36ch] truncate" />
                    </span>
                  ) : (
                    <span className="font-sans">{t('deployments.list.noEndpoint')}</span>
                  )}
                  <Link to={`/billing?deployment=${encodeURIComponent(nameStr)}`} className="inline-flex items-center gap-1 font-sans text-enterprise-indigo hover:text-enterprise-indigo/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.list.viewBilling')}</Link>
                  <Link to={`/observability?deploymentId=${encodeURIComponent(idStr)}`} className="inline-flex items-center gap-1 font-sans text-enterprise-indigo hover:text-enterprise-indigo/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.list.viewLogs')}</Link>
                </span>
              </NumberedRow>
            )
          })}
        </BlueprintGrid>
      )}
    </>
  )
}
