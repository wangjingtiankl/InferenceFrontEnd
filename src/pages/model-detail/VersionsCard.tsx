import { Link } from 'react-router-dom'
import type { UseQueryResult } from '@tanstack/react-query'
import { formatApiError } from '@/lib/api'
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
  const [tagFilter, setTagFilter] = useState('')
  // 一次只开一行的取回弹层（形状照 projects 导出位的 exportingId）
  const [retrievalFor, setRetrievalFor] = useState<ModelVersion | null>(null)

  const filteredVersions = versions.filter((v) => !tagFilter || (v.tag || '').toLowerCase().includes(tagFilter.toLowerCase()))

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
      cell: (v) => <DetectionCell dr={v.detectionResult} t={t} inheritedFrom={inheritedBaseLabel(v, versions)} detectedAt={v.detectedAt} />,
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
        // ADR-0051：hub 权重常驻 hub、可直接部署 —— 没有 Pin 中间态，available 即能部署也能取字节。
        v.lifecycleState === 'available' ? (
          <div className="flex items-center gap-2">
            <Link
              to={`/deployments?modelId=${modelId}&versionId=${v.id}`}
              className="inline-flex min-h-8 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 py-1 text-xs tabular-nums font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {t('modelDetail.versions.deploy')}
            </Link>
            {/* 取回出口（gh #198）：available 行既能部署也能取字节 —— 可点条件即
                「manifest 里有我们托管的字节」（hub 行的元数据/适配器字节在库里，
                权重走 hub 直读，所以不按 stagedAt 再筛一遍，那样会把适配器漏掉）。 */}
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

/**
 * 事实的来源标注 —— 适配器版本的那一格事实**说的是基础版本的形状**，不是它自己的。
 *
 * 后端两条路都复制 base 的 `detectionResult`（手动上传的 `createVersionFromBlobs`、
 * 训练派生的 `detectTrainedOutput`），所以「继承」是事实而不是推断；来源必须标在事实
 * 旁边 —— 只在 lineage 列写「适配器」不够：那一列讲的是这个版本的来路，读者读到的
 * 却是「识别为 llama · 24 GB」这样的数，会当成适配器自己的。基础版本自己的事实没有
 * 歧义，不标（噪音）。
 */
function inheritedBaseLabel(v: ModelVersion, versions: ModelVersion[]): string | null {
  if (v.lineageType !== 'fine_tune' || !v.parentVersionId) return null
  const parent = versions.find((p) => p.id === v.parentVersionId)
  return parent?.versionNumber != null ? `#${parent.versionNumber}` : shortId(v.parentVersionId)
}

/**
 * 事实的日期 —— 只到日（`YYYY-MM-DD`），时区跟本文件已有的日期渲染一致（用户本地时区，
 * 不是把 ISO 串按 UTC 裸切：那是**另一个**日历日）。事实本身没有日期（legacy 行、没有
 * 缓存事实的行）就什么都不显示 —— 不留空位、不写「—」。
 */
function factDay(iso: string | null | undefined): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function DetectionCell({
  dr,
  t,
  inheritedFrom,
  detectedAt,
}: {
  dr: DetectionResult
  t: TFunction
  inheritedFrom?: string | null
  detectedAt?: string | null
}) {
  if (!dr) return <span className="font-mono text-xs tabular-nums text-enterprise-muted">—</span>
  const hasDetails = (dr.warnings && dr.warnings.length > 0) || (dr.compatibleRuntimes && dr.compatibleRuntimes.length > 0)
  const day = factDay(detectedAt)
  return (
    <div className="max-w-[280px] space-y-1">
      {inheritedFrom ? (
        <div className="font-mono text-xs text-enterprise-muted">{t('modelDetail.detection.inherited', { version: inheritedFrom })}</div>
      ) : null}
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
      {day ? (
        <div className="font-mono text-xs text-enterprise-subtle">{t('modelDetail.detection.detectedAt', { date: day })}</div>
      ) : null}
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
