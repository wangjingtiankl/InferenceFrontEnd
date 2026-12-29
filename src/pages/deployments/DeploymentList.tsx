import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { DataToolbar } from '@/components/ui/data-toolbar'
import { ListSkeleton, ListEmpty, ListError } from '@/components/ui/list-row'
import { BlueprintGrid } from '@/components/blueprint/BlueprintGrid'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import { formatApiError } from '@/lib/api'
import { isDeploymentPollable } from '@/lib/states'
import { formatDeclaredSpec } from '@/lib/declaredSpec'
import { deploymentTermExpired, resolveColdStartProgress, toDeploymentView } from '@/lib/deploymentView'
import { ColdStartProgress } from '@/components/ColdStartProgress'
import { formatCount } from '@/lib/format'
import { formatDateLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { useTranslation } from 'react-i18next'
import type { DeploymentState } from '@/types/api'
import type { DeploymentsList } from './useDeploymentsList'

type GroupFilter = 'all' | 'servable' | 'working' | 'dormant' | 'failed'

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
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    const pred = GROUP_PILLS.find((p) => p.key === groupFilter)?.pred ?? (() => true)
    const q = search.trim().toLowerCase()
    return deployments.filter((d) => {
      if (!pred(d.state)) return false
      if (!q) return true
      return (
        (d.name ?? '').toLowerCase().includes(q) ||
        d.id.toLowerCase().includes(q) ||
        (d.versionId ?? '').toLowerCase().includes(q)
      )
    })
  }, [deployments, groupFilter, search])

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
        <div>
          <h2 className="text-section text-enterprise-text">{t('deployments.list.title')}</h2>
          <p className="text-xs text-enterprise-muted">{t('deployments.list.desc')}</p>
        </div>
      </div>

      {deployments.length > 0 ? (
        <DataToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={t('consoleUx.deployments.searchPlaceholder')}
          activeFilter={groupFilter}
          onFilterChange={setGroupFilter}
          filterAriaLabel={t('deployments.list.filterAria')}
          filters={GROUP_PILLS.map((p) => ({
            value: p.key,
            label: t(`deployments.filter.${p.key}`),
            count: deployments.filter((d) => p.pred(d.state)).length,
          }))}
          countLabel={`${formatCount(filtered.length, locale)} / ${formatCount(deployments.length, locale)}`}
        />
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
            onClearFilters={() => {
              setGroupFilter('all')
              setSearch('')
            }}
          />
        </div>
      ) : (
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border motion-list">
          {filtered.map((d, idx) => {
            const view = toDeploymentView(d)
            const dState = d.state
            const polling = isDeploymentPollable(d.state)
            const termExpired = deploymentTermExpired(d)
            const servable = (dState === 'ready' || dState === 'idle') && !termExpired
            const nameStr = d.name || d.id || '—'
            const idStr = d.id
            const num = String(idx + 1).padStart(2, '0')
            const h = humanStateLabel(dState, { t, domain: 'deployment' })
            const legacy = view.kind === 'reserved' && view.legacy
            const promise = view.kind === 'reserved'
              ? view.promise
                ? formatDeclaredSpec(view.promise)
                : undefined
              : t('deployments.list.meteredBilling')
            const description = [promise, polling ? t('deployments.list.polling') : undefined]
              .filter(Boolean)
              .join(' · ')
            const coldStartProgress = resolveColdStartProgress(d)
            return (
              <NumberedRow
                key={idStr || nameStr}
                num={num}
                title={nameStr}
                description={description || undefined}
                href={`/deployments/${idStr}`}
              >
                <span className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={termExpired ? 'secondary' : stateBadge(dState)} className="shrink-0 whitespace-nowrap font-mono text-xs tabular-nums" title={h.hint ? `${h.label} · ${h.hint}` : dState}>{h.label}</Badge>
                  {termExpired ? <Badge variant="secondary" className="shrink-0 whitespace-nowrap font-mono text-xs">{t('deploymentDetail.expiry.expiredTitle')}</Badge> : null}
                  {legacy ? <Badge variant="secondary">{t('deployments.legacyPackage')}</Badge> : null}
                  <CopyableId id={idStr} len={8} />
                  {servable ? (
                    <Link
                      to={`/playground?deployment=${encodeURIComponent(nameStr)}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex h-7 items-center whitespace-nowrap rounded-full border border-enterprise-indigo/40 bg-enterprise-indigo/10 px-3 text-xs font-medium tabular-nums text-enterprise-indigo hover:bg-enterprise-indigo/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                    >
                      {t('consoleUx.handoff.openPlayground')}
                    </Link>
                  ) : null}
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
                    <CopyableId id={d.versionId} />
                  </span>
                  {view.kind === 'reserved' && view.prepaid && view.reservedUntil ? (
                    <span className="font-sans">
                      {t('deployments.list.reservedWindow', { date: formatDateLocale(view.reservedUntil, locale) })}
                    </span>
                  ) : null}
                  {coldStartProgress ? <ColdStartProgress progress={coldStartProgress} variant="inline" /> : null}
                  {d.endpointUrl ? (
                    <span className="inline-flex items-center gap-1">
                      <span className="font-sans">{t('deploymentDetail.details.endpointUrl')}</span>
                      {termExpired ? (
                        <span className="max-w-[36ch] truncate text-enterprise-muted">{d.endpointUrl}</span>
                      ) : (
                        <CopyableId value={d.endpointUrl} len={40} monoClassName="max-w-[36ch] truncate" />
                      )}
                    </span>
                  ) : (
                    <span className="font-sans">{t('deployments.list.noEndpoint')}</span>
                  )}
                  <Link to={`/billing?tab=usage&deployment=${encodeURIComponent(idStr)}`} className="inline-flex items-center gap-1 font-sans text-enterprise-indigo hover:text-enterprise-indigo/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.list.viewBilling')}</Link>
                  <Link to={`/observability?tab=inspect&deploymentId=${encodeURIComponent(idStr)}`} className="inline-flex items-center gap-1 font-sans text-enterprise-indigo hover:text-enterprise-indigo/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.list.viewLogs')}</Link>
                </span>
              </NumberedRow>
            )
          })}
        </BlueprintGrid>
      )}
    </>
  )
}
