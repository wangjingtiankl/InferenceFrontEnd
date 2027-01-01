import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { PageHeader } from '@/components/PageHeader'
import { CopyableId } from '@/components/CopyableId'
import { JsonViewer } from '@/components/JsonViewer'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { DateField } from '@/components/ui/date-field'
import { EmptyState } from '@/components/ui/empty-state'
import { ListEmpty, ListError, ListSkeleton } from '@/components/ui/list-row'
import { Table, type Column } from '@/components/ui/table'
import { useOrgGuard } from '@/components/OrgGuard'
import { formatApiError } from '@/lib/api'
import {
  appendWalkPage,
  beginWalkLoad,
  failWalkLoad,
  isCurrentWalk,
  startWalk,
  walkSig,
  type WalkState,
} from '@/lib/keyset-walk'
import { useOrgQuery } from '@/lib/queries'
import {
  auditKeys,
  fetchAuditEntries,
  type AuditEntry,
  type AuditFilters,
} from '@/lib/resources/audit'
import { formatRelativeTimeLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { useOrg } from '@/stores/org'
import { Download } from 'lucide-react'

const PAGE_SIZE = 50
const NO_EXTRA: AuditEntry[] = []

const COMMON_RESOURCE_TYPES = ['deployment', 'model', 'training_job', 'eval_run', 'project', 'api_key', 'dataset', 'order', 'member']
const COMMON_ACTIONS = [
  'deployment.create',
  'deployment.release',
  'model.create',
  'model.delete',
  'training_job.create',
  'training_job.cancel',
  'eval_run.create',
  'api_key.create',
  'api_key.revoke',
  'member.add',
  'member.remove',
]

function resourceDetailPath(resourceType: string | null | undefined, resourceId: string | null | undefined): string | null {
  if (!resourceType || !resourceId) return null
  const t = resourceType.toLowerCase()
  if (t === 'deployment') return `/deployments/${encodeURIComponent(resourceId)}`
  if (t === 'model') return `/models/${encodeURIComponent(resourceId)}`
  if (t === 'training_job' || t === 'training') return `/training/${encodeURIComponent(resourceId)}`
  if (t === 'eval_run' || t === 'eval') return `/eval/${encodeURIComponent(resourceId)}`
  if (t === 'project') return `/projects/${encodeURIComponent(resourceId)}`
  return null
}

function csvCell(val: string): string {
  const escaped = val.replace(/"/g, '""')
  return `"${escaped}"`
}

type FilterDraft = {
  action: string
  resourceType: string
  actorId: string
  from: string
  to: string
}

export function Audit() {
  const { t } = useTranslation()
  const locale = useLocale((s) => s.locale)
  const activeOrgId = useOrg((s) => s.activeOrgId)
  const [searchParams, setSearchParams] = useSearchParams()
  const guard = useOrgGuard({
    titleKey: 'audit.noOrgTitle',
    descKey: 'audit.noOrgDesc',
    secondaryTo: '/notifications',
    secondaryLabelKey: 'audit.noOrgSecondary',
  })

  const action = searchParams.get('action') ?? ''
  const resourceType = searchParams.get('resourceType') ?? ''
  const actorId = searchParams.get('actorId') ?? ''
  const from = searchParams.get('from') ?? ''
  const to = searchParams.get('to') ?? ''

  const [draft, setDraft] = useState<FilterDraft>({ action, resourceType, actorId, from, to })
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- the URL is the source of truth for the filter state; the draft mirrors it
    setDraft({ action, resourceType, actorId, from, to })
  }, [action, resourceType, actorId, from, to])

  const filters = useMemo<AuditFilters>(
    () => ({
      action: action || undefined,
      resourceType: resourceType || undefined,
      actorId: actorId || undefined,
      after: from ? `${from}T00:00:00.000Z` : undefined,
      before: to ? `${to}T23:59:59.999Z` : undefined,
    }),
    [action, resourceType, actorId, from, to],
  )

  const entries = useOrgQuery(auditKeys.entries(filters), (orgId) =>
    fetchAuditEntries(orgId, filters, { limit: PAGE_SIZE }),
  )

  const sig = walkSig(activeOrgId, action, resourceType, actorId, from, to)
  const [walk, setWalk] = useState<WalkState<AuditEntry>>(startWalk<AuditEntry>(sig))

  const firstData = entries.data
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- a refetched page 1 starts a new walk; the reset belongs to the data, not to a render
    setWalk(startWalk<AuditEntry>(sig, firstData?.nextCursor ?? null))
  }, [firstData, sig])

  const isCurrent = isCurrentWalk(walk, sig)
  const extra = isCurrent ? walk.extra : NO_EXTRA
  const walkCursor = isCurrent ? walk.cursor : (firstData?.nextCursor ?? null)
  const moreErr = isCurrent ? walk.err : null
  const moreLoading = isCurrent && walk.loading

  const items = useMemo(() => [...(firstData?.entries ?? []), ...extra], [firstData, extra])
  const total = firstData?.total
  const hasFilters = Boolean(action || resourceType || actorId || from || to)

  const updateParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams)
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k)
      else next.set(k, v)
    }
    setSearchParams(next)
  }

  const dateRangeInvalid = Boolean(draft.from && draft.to && draft.from > draft.to)

  const applyFilters = () => {
    if (dateRangeInvalid) return
    updateParams({
      action: draft.action.trim(),
      resourceType: draft.resourceType.trim(),
      actorId: draft.actorId.trim(),
      from: draft.from,
      to: draft.to,
    })
  }

  const clearFilters = () => {
    updateParams({ action: null, resourceType: null, actorId: null, from: null, to: null })
  }

  const exportCsv = () => {
    const header = ['createdAt', 'actorId', 'action', 'resourceType', 'resourceId'].join(',')
    const rows = items.map((r) =>
      [r.createdAt, r.actorId, r.action, r.resourceType ?? '', r.resourceId ?? ''].map(csvCell).join(','),
    )
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `audit-log-${activeOrgId ?? 'org'}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const loadMore = async () => {
    if (!activeOrgId || !walkCursor) return
    const responseSig = sig
    const cursor = walkCursor
    setWalk((prev) => beginWalkLoad(prev, responseSig))
    try {
      const next = await fetchAuditEntries(activeOrgId, filters, {
        limit: PAGE_SIZE,
        cursor,
      })
      setWalk((prev) => appendWalkPage(prev, responseSig, next.entries, next.nextCursor))
    } catch (e) {
      setWalk((prev) => failWalkLoad(prev, responseSig, formatApiError(e, t('audit.loadMoreFailed'))))
    }
  }

  const columns = useMemo<Column<AuditEntry>[]>(
    () => [
      {
        id: 'time',
        header: t('audit.columns.time'),
        cell: (row) => {
          const relative = formatRelativeTimeLocale(row.createdAt, locale)
          return (
            <span className="whitespace-nowrap text-xs" title={relative.title}>
              {relative.label}
            </span>
          )
        },
      },
      {
        id: 'actor',
        header: t('audit.columns.actor'),
        cell: (row) =>
          row.actorId === 'anonymous' ? (
            <span className="text-xs text-enterprise-muted">{t('audit.actorAnonymous')}</span>
          ) : (
            <CopyableId id={row.actorId} middle />
          ),
      },
      {
        id: 'action',
        header: t('audit.columns.action'),
        cell: (row) => {
          const method = row.action.match(/^(GET|POST|PUT|PATCH|DELETE)\s+\//)?.[1]
          return method ? <details className="text-sm"><summary>{t('audit.columns.action')} · {method}</summary>
            <code className="block max-w-xs break-all py-2 text-xs text-enterprise-muted">{row.action}</code>
          </details> : <span className="text-sm">{row.action}</span>
        },
      },
      {
        id: 'resource',
        header: t('audit.columns.resource'),
        cell: (row) => {
          const path = resourceDetailPath(row.resourceType, row.resourceId)
          return row.resourceType ? (
            <span className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono text-enterprise-muted">{row.resourceType}</span>
              {row.resourceId ? <CopyableId id={row.resourceId} middle /> : null}
              {path ? (
                <Link to={path} className="text-enterprise-indigo hover:underline">
                  {t('consoleUx.audit.openResource')} →
                </Link>
              ) : null}
            </span>
          ) : (
            <span className="text-xs text-enterprise-muted">—</span>
          )
        },
      },
      {
        id: 'details',
        header: t('audit.columns.details'),
        cell: (row) =>
          row.details && Object.keys(row.details).length > 0 ? (
            <JsonViewer
              data={row.details}
              title={t('audit.detailsTitle')}
              collapsedLabel={t('audit.detailsCollapsedLabel')}
              variant="reference"
            />
          ) : (
            <span className="text-xs text-enterprise-muted">—</span>
          ),
      },
    ],
    [locale, t],
  )

  if (guard.state !== 'ready') {
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader titleKey="audit.title" descriptionKey="audit.description" />
        </div>
        {guard.node}
      </BlueprintShell>
    )
  }

  const body = () => {
    if (entries.isLoading) return <ListSkeleton count={5} />
    if (entries.isError) {
      return (
        <ListError
          message={formatApiError(entries.error, t('audit.loadFailed'))}
          onRetry={() => void entries.refetch()}
        />
      )
    }
    if (items.length === 0) {
      if (hasFilters) {
        return (
          <ListEmpty
            variant="filtered"
            title={t('audit.emptyFiltered')}
            onClearFilters={clearFilters}
          />
        )
      }
      return (
        <EmptyState
          illustration="generic"
          title={t('audit.empty')}
          description={t('audit.emptyDesc')}
        />
      )
    }
    return (
      <>
        <Table<AuditEntry>
          caption={t('audit.tableCaption')}
          ariaLabel={t('audit.tableCaption')}
          columns={columns}
          data={items}
          density="compact"
          getRowId={(row) => row.id}
        />
        {moreErr || walkCursor ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-enterprise-border bg-enterprise-raised px-4 py-2">
            <span className="font-mono text-xs text-enterprise-muted">
              {t('audit.loadedCount', { count: items.length })}
            </span>
            {moreErr ? (
              <span className="inline-flex items-center gap-2 text-xs text-enterprise-danger" role="alert">
                {moreErr}
                <Button variant="outline" size="sm" loading={moreLoading} onClick={() => void loadMore()}>
                  {t('common.retry')}
                </Button>
              </span>
            ) : walkCursor ? (
              <Button variant="outline" size="sm" loading={moreLoading} onClick={() => void loadMore()}>
                {moreLoading ? t('audit.loadingMore') : t('audit.loadMore')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </>
    )
  }

  return (
    <BlueprintShell>
      <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
        <PageHeader
          titleKey="audit.title"
          descriptionKey="audit.description"
          actions={
            <>
              <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">
                {t('audit.count', { count: total ?? items.length })}
              </Badge>
              {items.length > 0 ? (
                <Button type="button" variant="outline" size="sm" onClick={exportCsv} className="shrink-0 gap-1.5 text-xs">
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('consoleUx.audit.exportCsv')}
                </Button>
              ) : null}
            </>
          }
        />
      </div>
      <form
        aria-label={t('audit.filters.label')}
        className="flex flex-wrap items-end gap-3 border-b border-enterprise-border bg-enterprise-bg px-4 py-3"
        onSubmit={(e) => {
          e.preventDefault()
          applyFilters()
        }}
      >
        <div className="flex min-w-[12rem] flex-col gap-1">
          <Label htmlFor="audit-action">{t('audit.filters.action')}</Label>
          <Input
            id="audit-action"
            list="audit-action-suggestions"
            value={draft.action}
            placeholder={t('audit.filters.actionPlaceholder')}
            onChange={(e) => setDraft((d) => ({ ...d, action: e.target.value }))}
          />
          <datalist id="audit-action-suggestions">
            {COMMON_ACTIONS.map((a) => <option key={a} value={a} />)}
          </datalist>
        </div>
        <div className="flex min-w-[10rem] flex-col gap-1">
          <Label htmlFor="audit-resource-type">{t('audit.filters.resourceType')}</Label>
          <Input
            id="audit-resource-type"
            list="audit-resource-type-suggestions"
            value={draft.resourceType}
            placeholder={t('audit.filters.resourceTypePlaceholder')}
            onChange={(e) => setDraft((d) => ({ ...d, resourceType: e.target.value }))}
          />
          <datalist id="audit-resource-type-suggestions">
            {COMMON_RESOURCE_TYPES.map((rt) => <option key={rt} value={rt} />)}
          </datalist>
        </div>
        <div className="flex min-w-[12rem] flex-col gap-1">
          <Label htmlFor="audit-actor">{t('audit.filters.actor')}</Label>
          <Input
            id="audit-actor"
            value={draft.actorId}
            placeholder={t('audit.filters.actorPlaceholder')}
            onChange={(e) => setDraft((d) => ({ ...d, actorId: e.target.value }))}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="audit-from">{t('audit.filters.from')}</Label>
          <DateField
            id="audit-from"
            value={draft.from}
            aria-invalid={dateRangeInvalid}
            onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
            pickerLabel={`${t('audit.filters.from')} · ${t('common.datePicker')}`}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="audit-to">{t('audit.filters.to')}</Label>
          <DateField
            id="audit-to"
            value={draft.to}
            aria-invalid={dateRangeInvalid}
            onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
            pickerLabel={`${t('audit.filters.to')} · ${t('common.datePicker')}`}
          />
        </div>
        <Button type="submit" size="sm" disabled={dateRangeInvalid}>
          {t('audit.filters.apply')}
        </Button>
        {dateRangeInvalid ? (
          <p role="alert" className="w-full text-xs text-enterprise-danger">
            {t('audit.filters.invalidDateRange')}
          </p>
        ) : null}
        {hasFilters ? (
          <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
            {t('common.clearFilters')}
          </Button>
        ) : null}
      </form>
      {body()}
    </BlueprintShell>
  )
}
