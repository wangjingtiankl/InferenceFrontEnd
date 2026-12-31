import { Link } from 'react-router-dom'
import type { UseQueryResult } from '@tanstack/react-query'
import { explainError } from '@/lib/error-taxonomy'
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
  const [kindFilter, setKindFilter] = useState<'all' | 'base' | 'tuned'>('all')
  const [retrievalFor, setRetrievalFor] = useState<ModelVersion | null>(null)

  const baseCount = versions.filter((v) => v.lineageType !== 'fine_tune').length
  const tunedCount = versions.length - baseCount
  const filteredVersions = versions.filter(
    (v) =>
      (!tagFilter || (v.tag || '').toLowerCase().includes(tagFilter.toLowerCase())) &&
      (kindFilter === 'all' ||
        (kindFilter === 'tuned' ? v.lineageType === 'fine_tune' : v.lineageType !== 'fine_tune')),
  )

  const versionColumns: Array<Column<ModelVersion>> = [
    {
      id: 'number',
      header: t('modelDetail.versions.table.number'),
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden whitespace-nowrap sm:table-cell',
      cell: (v) => <span className="font-mono text-xs tabular-nums">#{v.versionNumber ?? '—'}</span>,
    },
    {
      id: 'tag',
      header: t('modelDetail.versions.table.tag'),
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
      cell: (v) =>
        v.lineageType === 'fine_tune' ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant="info"
              className="font-mono text-xs tabular-nums"
              title={t('modelDetail.versions.lineageAdapterTip', { parent: v.parentVersionId ? shortId(v.parentVersionId) : '—' })}
            >
              {t('modelDetail.versions.lineageAdapter')}
            </Badge>
            {v.sourceJobId ? (
              <Link
                to={`/training/${v.sourceJobId}`}
                className="text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                {t('modelDetail.versions.sourceJob')}
              </Link>
            ) : null}
          </div>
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
        v.lifecycleState === 'available' ? (
          <div className="flex items-center gap-2">
            <Link
              to={`/deployments?modelId=${modelId}&versionId=${v.id}`}
              className="inline-flex min-h-8 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 py-1 text-xs tabular-nums font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {t('modelDetail.versions.deploy')}
            </Link>
            {modelId ? (
              <Button size="sm" variant="outline" className="h-8 rounded-full px-3 text-xs tabular-nums" onClick={() => setRetrievalFor(v)}>
                {t('modelDetail.versions.retrieve.button')}
              </Button>
            ) : null}
            {v.lineageType !== 'fine_tune' && modelId ? (
              <Link
                to={`/training?modelId=${encodeURIComponent(modelId)}&versionId=${encodeURIComponent(v.id)}`}
                className="inline-flex min-h-8 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 py-1 text-xs tabular-nums font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                {t('modelDetail.versions.trainThisBase')}
              </Link>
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
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('modelDetail.versions.table.lineage')}>
                  {(
                    [
                      ['all', t('modelDetail.versions.kindAll'), versions.length],
                      ['base', t('modelDetail.versions.kindBase'), baseCount],
                      ['tuned', t('modelDetail.versions.kindTuned'), tunedCount],
                    ] as const
                  ).map(([kind, label, count]) => (
                    <button
                      key={kind}
                      type="button"
                      aria-pressed={kindFilter === kind}
                      onClick={() => setKindFilter(kind)}
                      className={`inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${kindFilter === kind ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:text-enterprise-text'}`}
                    >
                      {label} <span className="ml-1 font-mono tabular-nums">{count}</span>
                    </button>
                  ))}
                </div>

                {versionsListQ.isLoading ? (
                  <div className="space-y-2">
                    <Skeleton className="h-8" />
                    <Skeleton className="h-10" />
                    <Skeleton className="h-10" />
                    <Skeleton className="h-10" />
                  </div>
                ) : versionsListQ.isError ? (
                  <ListError message={explainError(versionsListQ.error, { scope: 'models', fallback: t('common.error'), t }).message} onRetry={() => versionsListQ.refetch()} />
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
                    onClearFilters={() => {
                      setTagFilter('')
                      setKindFilter('all')
                    }}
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

function inheritedBaseLabel(v: ModelVersion, versions: ModelVersion[]): string | null {
  if (v.lineageType !== 'fine_tune' || !v.parentVersionId) return null
  const parent = versions.find((p) => p.id === v.parentVersionId)
  return parent?.versionNumber != null ? `#${parent.versionNumber}` : shortId(v.parentVersionId)
}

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
