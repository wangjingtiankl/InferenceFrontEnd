import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { CopyableId } from '@/components/CopyableId'
import { ListRow, ListSkeleton, ListEmpty, ListError } from '@/components/ui/list-row'
import { isDeploymentPollable } from '@/lib/states'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'
import { formatCount } from '@/lib/format'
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
  const { list, deployments, isPolling } = dl
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('all')

  const filtered = useMemo(
    () => deployments.filter((d) => GROUP_PILLS.find((p) => p.key === groupFilter)?.pred(d.state) ?? true),
    [deployments, groupFilter],
  )

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>{t('deployments.list.title')}</CardTitle>
            <CardDescription>{t('deployments.list.desc')}</CardDescription>
          </div>
          {/* 轮询指示器 — 保留布局避免跳动，实现细节不再写成文案 */}
          <div className="flex min-h-[20px] items-center gap-2 text-xs" aria-live="polite" aria-atomic="true">
            <span
              className={`inline-flex items-center gap-1.5 ${isPolling ? 'text-enterprise-indigo' : 'invisible'} motion-safe:transition-opacity motion-reduce:transition-none`}
              role="status"
              aria-hidden={!isPolling}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
              {t('deployments.stateMachine.polling', { seconds: DEPLOYMENT_POLL_MS / 1000 })}
            </span>
            <span className="sr-only">{isPolling ? t('deployments.stateMachine.pollingAria', { seconds: DEPLOYMENT_POLL_MS / 1000 }) : t('deployments.stateMachine.idle')}</span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {deployments.length > 0 ? (
          <div className="mb-3 flex flex-wrap items-center gap-2">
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
          <ListSkeleton count={3} />
        ) : list.isError ? (
          <ListError message={list.error instanceof Error ? list.error.message : t('deployments.error.loadDeployments')} onRetry={() => list.refetch()} />
        ) : deployments.length === 0 ? (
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
        ) : filtered.length === 0 ? (
          <ListEmpty
            variant="filtered"
            illustration="search"
            title={t('deployments.list.noMatch')}
            onClearFilters={() => setGroupFilter('all')}
          />
        ) : (
          <div className="space-y-2 motion-list">
            {filtered.map((d) => {
              const dr = d as unknown as Record<string, unknown>
              const dState = String(dr.state ?? 'unknown')
              const polling = isDeploymentPollable(d.state)
              const nameStr = String(dr.name ?? String(dr.id ?? '—'))
              const idStr = String(dr.id ?? '')
              return (
                <ListRow
                  key={String(dr.id ?? dr.name ?? '')}
                  id={String(dr.id ?? '')}
                  title={nameStr}
                  titleMono
                  badgeLabel={dState}
                  stateDomain="deployment"
                  primarySpec={`${String(dr.gpuType ?? '—')}×${String(dr.gpuCount ?? '—')}${polling ? ` · ${t('deployments.list.polling')}` : ''}`}
                  createdAt={dr.createdAt}
                  href={`/deployments/${String(dr.id ?? '')}`}
                  ariaLabel={`${nameStr} ${dState} ${String(dr.gpuType ?? '')}×${String(dr.gpuCount ?? '')}`}
                  action={
                    <Link
                      to={`/deployments/${String(dr.id ?? '')}`}
                      className="inline-flex min-h-8 items-center justify-center whitespace-nowrap rounded-full border border-enterprise-border px-3 py-1 text-xs font-medium text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                    >
                      {t('deployments.list.open')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                    </Link>
                  }
                  expandContent={
                    <div className="space-y-2 font-mono text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-sans">{t('deployments.list.version')}</span>
                        <CopyableId id={dr.versionId} />
                        <span aria-hidden="true">·</span>
                        <span className="font-sans">{t('deployments.list.idle', { seconds: String(dr.idleTimeoutSeconds ?? '—') })}</span>
                      </div>
                      {dr.endpointUrl ? <div className="truncate">{t('deployments.list.endpoint', { url: String(dr.endpointUrl) })}</div> : <div className="font-sans text-enterprise-muted">{t('deployments.list.noEndpoint')}</div>}
                      <div className="flex flex-wrap gap-3 border-t border-enterprise-border pt-2">
                        <Link to={`/billing?deployment=${encodeURIComponent(nameStr)}`} className="inline-flex items-center gap-1 font-sans text-xs text-enterprise-indigo hover:text-[#6366F1]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.list.viewBilling')}</Link>
                        <Link to={`/observability?deploymentId=${encodeURIComponent(idStr)}`} className="inline-flex items-center gap-1 font-sans text-xs text-enterprise-indigo hover:text-[#6366F1]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.list.viewLogs')}</Link>
                      </div>
                    </div>
                  }
                />
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
