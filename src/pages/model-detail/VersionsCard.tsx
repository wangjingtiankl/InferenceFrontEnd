import { Link } from 'react-router-dom'
import { useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { formatApiError } from '@/lib/api'
import { useOrgMutation } from '@/lib/queries'
import { modelsKeys } from '@/lib/resources/models'
import { pinVersion } from '@/lib/resources/hubImport'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Badge, humanStateLabel, stateBadge, type BadgeVariant } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { TerminalCard } from '@/components/blueprint/TerminalCard'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, type Column } from '@/components/ui/table'
import { ListError, EmptyState } from '@/components/ui/list-row'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/components/ui/toast'
import { formatDateLocale, shortId } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { useState } from 'react'
import type { TFunction } from 'i18next'
import type { ModelVersion, DetectionResult } from '@/types/api'
import { RetrievalDialog } from './RetrievalDialog'

// 'failed' has no version-domain mapping — humanStateLabel would fall back to
// the deployment-domain wording ('Deploy failed'), so label it explicitly.
export function versionStateLabel(s: string, t: TFunction): string {
  return s === 'failed' ? t('modelDetail.versions.stateFailed') : humanStateLabel(s, { t }).label
}

export function VersionsCard({
  modelId,
  versions,
  versionsListQ,
  validatingElapsed,
}: {
  modelId: string | undefined
  versions: ModelVersion[]
  versionsListQ: UseQueryResult<ModelVersion[], Error>
  validatingElapsed: number
}) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [tagFilter, setTagFilter] = useState('')
  // 一次只开一行的取回弹层（形状照 projects 导出位的 exportingId）
  const [retrievalFor, setRetrievalFor] = useState<ModelVersion | null>(null)

  const filteredVersions = versions.filter((v) => !tagFilter || (v.tag || '').toLowerCase().includes(tagFilter.toLowerCase()))

  // Pin-to-storage: synchronous server-side staging of a hub version's weight bytes
  // — minutes for large weights, so the button swaps to progress copy while pending.
  const pin = useOrgMutation(
    (orgId, versionId: string) => pinVersion(orgId, versionId),
    {
      onSuccess: (data) => {
        void qc.invalidateQueries({ queryKey: modelsKeys.all(activeOrgId) })
        toast({
          variant: 'success',
          title: data.alreadyPinned ? t('modelDetail.versions.hub.pinned') : t('modelDetail.versions.hub.pinSuccessTitle'),
          description: t('modelDetail.versions.hub.pinSuccessDesc', { files: data.newlyStaged.files, bytes: data.newlyStaged.bytes }),
        })
      },
      onError: (e: unknown) => {
        const m = formatApiError(e, t('modelDetail.versions.hub.pinFailed'))
        toast({ variant: 'error', title: t('modelDetail.versions.hub.pinFailed'), description: m })
      },
    },
  )

  const versionColumns: Array<Column<ModelVersion>> = [
    {
      id: 'number',
      header: t('modelDetail.versions.table.number'),
      // 手机端隐藏序号列 — 标签足以定位版本，给「部署」操作列让出首屏宽度
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden whitespace-nowrap sm:table-cell',
      cell: (v) => <span className="font-mono text-xs tabular-nums">#{v.versionNumber ?? '—'}</span>,
    },
    {
      id: 'tag',
      header: t('modelDetail.versions.table.tag'),
      // 7rem 下限 — hub 徽章内容可换行；9rem 会把「部署」操作列挤出手机首屏
      cellClassName: 'min-w-[7rem]',
      cell: (v) => (
        <div className="font-mono text-xs tabular-nums">
          <div>{v.tag ?? '—'}</div>
          {v.source === 'hub' && (
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <Badge variant="info" className="font-mono text-xs tabular-nums">
                {t('modelDetail.versions.hub.badge')}
              </Badge>
              {v.hubRef ? <CopyableId value={v.hubRef} len={16} /> : null}
              {v.stagedAt ? (
                <Badge variant="success" className="font-mono text-xs tabular-nums">
                  {t('modelDetail.versions.hub.pinned')}
                </Badge>
              ) : null}
            </div>
          )}
        </div>
      ),
    },
    {
      id: 'state',
      header: t('modelDetail.versions.table.state'),
      // <sm 收起 — 操作列本身编码了状态（可用→部署 / 校验中→脉冲），给徽章行让宽
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden whitespace-nowrap sm:table-cell',
      cell: (v) => (
        <Badge variant={stateBadge(v.lifecycleState)} className="font-mono text-xs tabular-nums" title={v.lifecycleState}>
          {versionStateLabel(v.lifecycleState, t)}
        </Badge>
      ),
    },
    {
      id: 'detection',
      header: t('modelDetail.versions.table.detection'),
      headerClassName: 'hidden md:table-cell',
      cellClassName: 'min-w-[11rem] hidden md:table-cell',
      cell: (v) => <DetectionCell dr={v.detectionResult} t={t} />,
    },
    {
      id: 'lineage',
      header: t('modelDetail.versions.table.lineage'),
      headerClassName: 'hidden lg:table-cell',
      cellClassName: 'hidden whitespace-nowrap font-mono lg:table-cell',
      // ADR-0045 lineage badge — fine_tune rows are BYO adapters mounted on a
      // base version (tooltip names the parent), everything else is base weights.
      cell: (v) =>
        v.lineageType === 'fine_tune' ? (
          <Badge
            variant="info"
            className="font-mono text-xs tabular-nums"
            title={t('modelDetail.versions.lineageAdapterTip', { parent: v.parentVersionId ? shortId(v.parentVersionId) : '—' })}
          >
            {t('modelDetail.versions.lineageAdapter')}
          </Badge>
        ) : (
          <Badge variant="secondary" className="font-mono text-xs tabular-nums" title={t('modelDetail.versions.lineageBaseTip')}>
            {t('modelDetail.versions.lineageBase')}
          </Badge>
        ),
    },
    {
      id: 'created',
      header: t('modelDetail.versions.table.created'),
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden whitespace-nowrap text-enterprise-muted sm:table-cell',
      cell: (v) => (
        <span className="font-mono" title={v.createdAt ?? ''}>
          {formatDateLocale(v.createdAt, locale)}
        </span>
      ),
    },
    {
      id: 'action',
      header: t('modelDetail.versions.table.action'),
      cellClassName: 'whitespace-nowrap',
      cell: (v) =>
        v.source === 'hub' && !v.stagedAt ? (
          <Button
            size="sm"
            variant="outline"
            loading={pin.isPending && pin.variables === v.id}
            disabled={pin.isPending && pin.variables === v.id}
            className="h-8 rounded-full px-3 text-xs tabular-nums"
            onClick={() => pin.mutate(v.id)}
          >
            {pin.isPending && pin.variables === v.id
              ? t('modelDetail.versions.hub.pinPending')
              : t('modelDetail.versions.hub.pin')}
          </Button>
        ) : v.lifecycleState === 'available' ? (
          <div className="flex items-center gap-2">
            <Link
              to={`/deployments?modelId=${modelId}&versionId=${v.id}`}
              className="inline-flex min-h-8 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 py-1 text-xs tabular-nums font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {t('modelDetail.versions.deploy')}
            </Link>
            {/* 取回出口（gh #198）：不进上面那条互斥三元链 —— 一个已 Pin 的 hub 行既该能
                部署也该能取字节，塞进链条就是二选一。可点条件即「manifest 里有我们托管的字节」：
                未 Pin 的 hub 行走上面那条 Pin 分支，到不了这里；upload/fine_tune 行的适配器
                字节本来就在库里，所以不按 stagedAt 再筛一遍（那样会把适配器漏掉）。 */}
            {modelId ? (
              <Button size="sm" variant="outline" className="h-8 rounded-full px-3 text-xs tabular-nums" onClick={() => setRetrievalFor(v)}>
                {t('modelDetail.versions.retrieve.button')}
              </Button>
            ) : null}
          </div>
        ) : v.lifecycleState === 'validating' ? (
          <span className="inline-flex items-center gap-1 text-xs tabular-nums text-enterprise-text">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-enterprise-success motion-reduce:animate-none" aria-hidden="true" /> {t('modelDetail.versions.validatingWithSeconds', { seconds: validatingElapsed })}
          </span>
        ) : (
          <span className="font-mono text-xs tabular-nums text-enterprise-muted">—</span>
        ),
    },
  ]

  return (
    <>
          <BlueprintGridCell className="bg-enterprise-surface p-0">
            <TerminalCard
              title={t('modelDetail.versions.title')}
              subtitle={t('modelDetail.versions.subtitle')}
              headerAction={
                <span className="hidden text-xs tabular-nums text-enterprise-muted sm:inline">{t('modelDetail.versions.total', { count: versions.length })}</span>
              }
              className="rounded-none border-0 shadow-none"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 max-w-xs">
                    <Input
                      placeholder={t('modelDetail.versions.filterPlaceholder')}
                      value={tagFilter}
                      onChange={(e) => setTagFilter(e.target.value)}
                      className="rounded-none pr-8 font-mono text-xs tabular-nums"
                      aria-label={t('modelDetail.versions.filterPlaceholder')}
                    />
                    {tagFilter && (
                      <IconButton
                        type="button"
                        onClick={() => setTagFilter('')}
                        className="absolute right-1 top-1/2 h-6 w-6 -translate-y-1/2 text-enterprise-muted hover:bg-enterprise-raised"
                        aria-label={t('modelDetail.versions.filterClear')}
                        size="sm"
                        variant="ghost"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </IconButton>
                    )}
                  </div>
                  <span className="text-xs tabular-nums text-enterprise-muted">{t('modelDetail.versions.shown', { count: filteredVersions.length })}</span>
                </div>

                {versionsListQ.isLoading ? (
                  <div className="space-y-2">
                    <Skeleton className="h-8" />
                    <Skeleton className="h-10" />
                    <Skeleton className="h-10" />
                    <Skeleton className="h-10" />
                  </div>
                ) : versionsListQ.isError ? (
                  <ListError message={formatApiError(versionsListQ.error, t('common.error'))} onRetry={() => versionsListQ.refetch()} />
                ) : versions.length === 0 ? (
                  <EmptyState
                    illustration="models"
                    title={t('modelDetail.versions.emptyNoVersions')}
                    action={
                      <Link
                        to="/models"
                        className="inline-flex min-h-11 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-5 text-sm font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                      >
                        {t('modelDetail.versions.goImport')}
                      </Link>
                    }
                  />
                ) : filteredVersions.length === 0 ? (
                  <EmptyState
                    variant="filtered"
                    illustration="search"
                    title={t('modelDetail.versions.emptyNoMatch')}
                    onClearFilters={() => setTagFilter('')}
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <Table<ModelVersion>
                      caption={t('modelDetail.versions.table.caption')}
                      ariaLabel={t('modelDetail.versions.table.caption')}
                      columns={versionColumns}
                      data={filteredVersions}
                      getRowId={(v) => v.id}
                      emptyText={t('modelDetail.versions.emptyNoMatch')}
                      className="border border-enterprise-border lg:min-w-[720px]"
                    />
                  </div>
                )}
              </div>
            </TerminalCard>
          </BlueprintGridCell>
      {retrievalFor && modelId ? (
        <RetrievalDialog
          onClose={() => setRetrievalFor(null)}
          modelId={modelId}
          versionId={retrievalFor.id}
          versionLabel={`#${retrievalFor.versionNumber ?? '—'}`}
        />
      ) : null}
    </>
  )
}

function DetectionCell({ dr, t }: { dr: DetectionResult; t: TFunction }) {
  if (!dr) return <span className="font-mono text-xs tabular-nums text-enterprise-muted">—</span>
  const hasDetails = (dr.warnings && dr.warnings.length > 0) || (dr.compatibleRuntimes && dr.compatibleRuntimes.length > 0)
  return (
    <div className="max-w-[280px] space-y-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="secondary" className="font-mono text-xs tabular-nums">
          {dr.family ?? '—'}
        </Badge>
        <Badge variant={confidenceBadge(dr.confidence)} className="font-mono text-xs tabular-nums">
          {dr.confidence ?? '—'}
        </Badge>
        {typeof dr.minVramMb === 'number' && <span className="font-mono text-xs tabular-nums text-enterprise-muted">{dr.minVramMb} MB</span>}
      </div>
      {(dr.architecture || typeof dr.detectedVia === 'number') && (
        <div
          className="truncate font-mono text-xs tabular-nums text-enterprise-muted"
          title={`${dr.architecture ?? ''} ${typeof dr.detectedVia === 'number' ? t('modelDetail.detection.via', { via: dr.detectedVia }) : ''}`}
        >
          {dr.architecture && <span className="truncate">{dr.architecture}</span>}
          {dr.architecture && typeof dr.detectedVia === 'number' && (
            <span className="text-enterprise-muted" aria-hidden="true">
              {' '}
              ·{' '}
            </span>
          )}
          {typeof dr.detectedVia === 'number' && <span className="text-enterprise-muted">{t('modelDetail.detection.via', { via: dr.detectedVia })}</span>}
        </div>
      )}
      {hasDetails && (
        <details className="group">
          <summary className="cursor-pointer list-none rounded-none text-xs tabular-nums text-enterprise-muted underline underline-offset-2 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
            {t('modelDetail.detection.details')}
          </summary>
          <div className="mt-1 space-y-1">
            {dr.warnings && dr.warnings.length > 0 && <div className="font-mono text-xs tabular-nums text-enterprise-muted">{t('modelDetail.detection.warnings', { warnings: dr.warnings.join(', ') })}</div>}
            {dr.compatibleRuntimes && dr.compatibleRuntimes.length > 0 && (
              <div className="font-mono text-xs tabular-nums text-enterprise-muted">{t('modelDetail.detection.runtimes', { runtimes: dr.compatibleRuntimes.map((r) => r.runtime).join(', ') })}</div>
            )}
          </div>
        </details>
      )}
    </div>
  )
}

function confidenceBadge(c: string): BadgeVariant {
  switch (c) {
    case 'high':
      return 'success'
    case 'medium':
      return 'info'
    case 'low':
      return 'warning'
    case 'very_low':
      return 'danger'
    default:
      return 'secondary'
  }
}
