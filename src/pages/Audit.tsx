import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { PageHeader } from '@/components/PageHeader'
import { CopyableId } from '@/components/CopyableId'
import { JsonViewer } from '@/components/JsonViewer'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { ListEmpty, ListError, ListSkeleton } from '@/components/ui/list-row'
import { Table, type Column } from '@/components/ui/table'
import { useOrgGuard } from '@/components/OrgGuard'
import { formatApiError } from '@/lib/api'
import { useOrgQuery } from '@/lib/queries'
import {
  auditKeys,
  fetchAuditEntries,
  type AuditEntry,
  type AuditFilters,
} from '@/lib/resources/audit'
import { formatRelativeTimeLocale, shortIdMiddle } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { useOrg } from '@/stores/org'

/** One page of the trail. The backend caps a page at 200; 50 keeps the list
 *  readable and the keyset walk honest. */
const PAGE_SIZE = 50

/** The walk's own state — the pages it appended, the cursor it will ask with
 *  next, and its error. `sig` names the trail it belongs to (the org + the
 *  filter set), so a page from a walk that is no longer on screen can never
 *  be mixed into the current one. */
type WalkState = {
  sig: string
  extra: AuditEntry[]
  cursor: string | null
  err: string | null
  loading: boolean
}

const EMPTY_WALK: Omit<WalkState, 'sig'> = { extra: [], cursor: null, err: null, loading: false }

/** The filter set the URL carries — `from`/`to` are calendar days, the wire
 *  wants instants, so the page converts at the edge. */
type FilterDraft = {
  action: string
  resourceType: string
  actorId: string
  from: string
  to: string
}

/**
 * The org's audit trail (`GET /audit/entries`).
 *
 * It is a READ surface: one row per mutating request plus the framework's own
 * org/member/subscription events, newest first. Nothing here mutates anything
 * — the rows are the platform's own record of who changed what.
 *
 * The filter set lives in the URL (action / resource family / actor / date
 * range) so a trail can be linked, reloaded and bookmarked. The wire's
 * `after`/`before` are instants; the page carries calendar days and converts.
 *
 * Pagination is the backend's keyset (`?cursor=` = the last id of the
 * previous page), walked with a "load more" button — the same shape the
 * notifications inbox and the billing lines use. `total` is only meaningful on
 * the FIRST page: the backend counts with the cursor condition applied, so it
 * shrinks page by page.
 */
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

  // "Load more" walk state: page 1 is the query; the appended pages live in
  // the walk's own state.
  //
  // A walk is identified by the org + the filter set it belongs to, and the
  // state CARRIES that identity. A page that lands after the walk moved on (an
  // org switch, a filter change) therefore belongs to a trail that is no longer
  // on screen: it is never rendered, never appended to the current walk, and
  // never advances the current cursor. No ref, no reset race — the identity
  // decides what is visible.
  const walkSig = `${activeOrgId ?? ''}|${action}|${resourceType}|${actorId}|${from}|${to}`
  const [walk, setWalk] = useState<WalkState>({ ...EMPTY_WALK, sig: walkSig })

  const firstData = entries.data
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- a refetched page 1 starts a new walk; the reset belongs to the data, not to a render
    setWalk({ ...EMPTY_WALK, sig: walkSig, cursor: firstData?.nextCursor ?? null })
  }, [firstData, walkSig])

  // Only the CURRENT walk's state reaches the screen.
  const isCurrent = walk.sig === walkSig
  const extra = isCurrent ? walk.extra : EMPTY_WALK.extra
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

  const applyFilters = () => {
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

  const loadMore = async () => {
    if (!activeOrgId || !walkCursor) return
    // The walk this page belongs to — captured at the click, so a response
    // that arrives after the walk moved on knows which trail it serves.
    const sig = walkSig
    const cursor = walkCursor
    setWalk((prev) => (prev.sig === sig ? { ...prev, loading: true, err: null } : prev))
    try {
      const next = await fetchAuditEntries(activeOrgId, filters, {
        limit: PAGE_SIZE,
        cursor,
      })
      setWalk((prev) => {
        // The walk moved on under us (an org switch or a filter change): this
        // page belongs to a trail that is no longer on screen. Dropping it keeps
        // ONE org's ledger under ONE header and keeps the cursor from advancing
        // a walk that no longer exists.
        if (prev.sig !== sig) return prev
        return { ...prev, extra: [...prev.extra, ...next.entries], cursor: next.nextCursor, loading: false }
      })
    } catch (e) {
      setWalk((prev) =>
        prev.sig === sig
          ? { ...prev, err: formatApiError(e, t('audit.loadMoreFailed')), loading: false }
          : prev,
      )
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
            <span
              className="whitespace-nowrap font-mono text-xs text-enterprise-muted"
              title={row.actorId}
            >
              {shortIdMiddle(row.actorId)}
            </span>
          ),
      },
      {
        id: 'action',
        header: t('audit.columns.action'),
        cell: (row) => <span className="font-mono text-xs">{row.action}</span>,
      },
      {
        id: 'resource',
        header: t('audit.columns.resource'),
        cell: (row) =>
          row.resourceType ? (
            <span className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono text-enterprise-muted">{row.resourceType}</span>
              {row.resourceId ? <CopyableId id={row.resourceId} middle /> : null}
            </span>
          ) : (
            <span className="text-xs text-enterprise-muted">—</span>
          ),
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
            <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">
              {t('audit.count', { count: total ?? items.length })}
            </Badge>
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
            value={draft.action}
            placeholder={t('audit.filters.actionPlaceholder')}
            onChange={(e) => setDraft((d) => ({ ...d, action: e.target.value }))}
          />
        </div>
        <div className="flex min-w-[10rem] flex-col gap-1">
          <Label htmlFor="audit-resource-type">{t('audit.filters.resourceType')}</Label>
          <Input
            id="audit-resource-type"
            value={draft.resourceType}
            placeholder={t('audit.filters.resourceTypePlaceholder')}
            onChange={(e) => setDraft((d) => ({ ...d, resourceType: e.target.value }))}
          />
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
          <Input
            id="audit-from"
            type="date"
            value={draft.from}
            onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="audit-to">{t('audit.filters.to')}</Label>
          <Input
            id="audit-to"
            type="date"
            value={draft.to}
            onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
          />
        </div>
        <Button type="submit" size="sm">
          {t('audit.filters.apply')}
        </Button>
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
