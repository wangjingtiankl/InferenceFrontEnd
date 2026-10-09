import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useOrgGuard } from '@/components/OrgGuard'
import { formatApiError, type TranslateFn } from '@/lib/api'
import { useOrgQuery } from '@/lib/queries'
import { catalogKeys, fetchCatalog } from '@/lib/resources/catalog'
import type { CatalogEntry } from '@/lib/resources/catalog'
import { formatPrice } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { Badge, stateBadge, humanStateLabel } from '@/components/ui/badge'
import type { BadgeVariant } from '@/components/ui/badge'
import { Table } from '@/components/ui/table'
import type { Column } from '@/components/ui/table'
import { CopyableId } from '@/components/CopyableId'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { PageHeader } from '@/components/PageHeader'
import { ListError, ListSkeleton, ListEmpty } from '@/components/ui/list-row'

// State pills: semantic color on the TEXT inside an outline badge — same
// treatment as other list pages (text color wins regardless of CSS order).
const STATE_PILL_TEXT: Record<BadgeVariant, string> = {
  default: 'text-enterprise-indigo',
  secondary: '',
  success: 'text-enterprise-success',
  warning: 'text-enterprise-warning',
  danger: 'text-enterprise-danger',
  info: 'text-enterprise-indigo',
  outline: '',
}

const CATALOG_STATE_VARIANT: Record<CatalogEntry['status'], BadgeVariant> = {
  warm: 'success',
  provisioning: 'info',
  cold: 'warning',
  paused: 'danger',
}

/**
 * 模型目录（/catalog）— ADR-0041 Track A：平台精选共享模型的按量 per-token
 * 目录。`modelKey` 就是 /v1 请求体里的 `model` 字段值；非 warm 条目以显式
 * 状态呈现（不可调用时 gateway 返回 503，前端如实展示，不做隐藏）。
 */
export function Catalog() {
  const { t } = useTranslation()
  const tr: TranslateFn = t
  const { locale } = useLocale()
  const orgGuard = useOrgGuard({ titleKey: 'catalog.selectOrg' })

  const catalog = useOrgQuery(catalogKeys.list, (orgId) => fetchCatalog(orgId))
  const rows = catalog.data ?? []

  const columns: Column<CatalogEntry>[] = useMemo(
    () => [
      {
        id: 'model',
        header: t('catalog.table.model'),
        cell: (e) => (
          <div className="min-w-0">
            <div className="truncate text-enterprise-text">{e.displayName || e.modelKey}</div>
            <CopyableId id={e.modelKey} />
          </div>
        ),
      },
      {
        id: 'price',
        header: t('catalog.table.price'),
        // 数字整体 nowrap，单位段允许换到下一行 — 手机上价格不被右缘裁切
        cell: (e) => (
          <span className="font-mono tabular-nums text-enterprise-text">
            <span className="whitespace-nowrap">{formatPrice(e.perMillionTokensCents / 100, { locale })}</span>{' '}
            <span className="whitespace-nowrap text-enterprise-muted">{t('catalog.perMillion')}</span>
          </span>
        ),
      },
      {
        id: 'status',
        header: t('catalog.table.status'),
        headerClassName: 'hidden sm:table-cell',
        cellClassName: 'hidden sm:table-cell',
        cell: (e) => (
          <Badge variant="outline" className="px-1.5 py-0">
            <span className={STATE_PILL_TEXT[CATALOG_STATE_VARIANT[e.status] ?? stateBadge(e.status, 'catalog')]}>
              {humanStateLabel(e.status, { t: tr, domain: 'catalog' }).label}
            </span>
          </Badge>
        ),
      },
      {
        id: 'usage',
        header: t('catalog.table.usage'),
        // 调用示例列整段 code 宽且模型 cell 已带 modelKey 复制 — 手机端隐藏
        headerClassName: 'hidden md:table-cell',
        cellClassName: 'hidden md:table-cell',
        cell: (e) => (
          <code className="rounded-control bg-enterprise-bg px-1.5 py-0.5 font-mono text-xs text-enterprise-muted">
            {`"model": "${e.modelKey}"`}
          </code>
        ),
      },
    ],
    [t, tr, locale],
  )

  if (orgGuard.state !== 'ready') {
    return (
      <BlueprintShell>
        <div className="space-y-0">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
            <PageHeader titleKey="catalog.title" descriptionKey="catalog.description" />
          </div>
          <div className="p-4">{orgGuard.node}</div>
        </div>
      </BlueprintShell>
    )
  }

  return (
    <BlueprintShell>
      <div className="space-y-0">
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="catalog.title"
            descriptionKey="catalog.description"
            actions={
              <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">
                {t('catalog.count', { count: rows.length })}
              </Badge>
            }
          />
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-enterprise-text">{t('catalog.listTitle')}</h2>
              <span className="text-xs text-enterprise-muted">{t('catalog.listSubtitle')}</span>
            </div>
          </div>

          {catalog.isLoading ? (
            <div className="p-4">
              <ListSkeleton count={3} />
            </div>
          ) : catalog.isError ? (
            <div className="p-4">
              <ListError
                message={formatApiError(catalog.error, t('catalog.errors.failedToLoad'))}
                onRetry={() => void catalog.refetch()}
              />
            </div>
          ) : rows.length === 0 ? (
            <div className="p-4">
              <ListEmpty illustration="generic" title={t('catalog.empty')} />
            </div>
          ) : (
            <div className="p-4">
              <Table
                caption={t('catalog.tableCaption')}
                columns={columns}
                data={rows}
                density="compact"
                emptyText={t('catalog.empty')}
                getRowId={(e) => e.modelKey}
              />
            </div>
          )}
        </div>
      </div>
    </BlueprintShell>
  )
}
