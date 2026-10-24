import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { ListEmpty, ListError, ListSkeleton } from '@/components/ui/list-row'
import { useOrgGuard } from '@/components/OrgGuard'
import { formatApiError } from '@/lib/api'
import { useOrgMutation, useOrgQuery } from '@/lib/queries'
import {
  archiveNotification,
  fetchInbox,
  markAllNotificationsRead,
  markNotificationRead,
  notificationActionPath,
  notificationsKeys,
  type InboxStatus,
  type Notification,
} from '@/lib/resources/notifications'
import { formatRelativeTimeLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { useOrg } from '@/stores/org'

/** One page of the inbox. The hub caps a page at 100; 50 is one screen of
 *  notices and keeps the console's single-shot read honest. Page 1 rides
 *  useOrgQuery per status filter; "load more" continues the SAME keyset walk
 *  by echoing nextCursor back (the hub's cursor is the last notification id,
 *  stable across pages) — same pattern as billing's inference lines. */
const INBOX_PAGE_SIZE = 50

/** The walk's own state — the pages it appended, the cursor it will ask with
 *  next, and its error. `sig` names the inbox it belongs to (the org + the
 *  status filter), so a page from a walk that is no longer on screen can never
 *  be mixed into the current one. */
type WalkState = {
  sig: string
  extra: Notification[]
  cursor: string | null
  err: string | null
  loading: boolean
}

const EMPTY_WALK: Omit<WalkState, 'sig'> = { extra: [], cursor: null, err: null, loading: false }

/**
 * In-app notifications inbox — the console's read surface for the notifications
 * hub (`GET /notifications/inbox`).
 *
 * It is an inbox of NOTICES: alerts, billing reminders and operational events
 * the platform sent this org, per-user. Opening one does nothing; an item that
 * carries an action (`data.actionUrl`) links to the console page that fixes the
 * condition — that is the whole point of the refill reminder, whose link lands
 * on `/billing?topup=<shortfall>` already pre-filled. Nothing here pays, tops
 * up or collects anything: the link only navigates.
 */
export function Notifications() {
  const { t } = useTranslation()
  const locale = useLocale((s) => s.locale)
  const activeOrgId = useOrg((s) => s.activeOrgId)
  const qc = useQueryClient()
  const guard = useOrgGuard({
    titleKey: 'notifications.noOrgTitle',
    descKey: 'notifications.noOrgDesc',
    secondaryTo: '/billing',
    secondaryLabelKey: 'notifications.noOrgSecondary',
  })

  const [status, setStatus] = useState<InboxStatus>('all')
  const inbox = useOrgQuery(notificationsKeys.inbox(status), (orgId) =>
    fetchInbox(orgId, { status, limit: INBOX_PAGE_SIZE }),
  )

  // "Load more" walk state: page 1 is the query; the appended pages live in
  // the walk's own state.
  //
  // A walk is identified by the org + the status filter it belongs to, and the
  // state CARRIES that identity. A page that lands after the walk moved on (an
  // org switch, a status change) therefore belongs to an inbox that is no
  // longer on screen: it is never rendered, never appended to the current
  // walk, and never advances the current cursor. No ref, no reset race — the
  // identity decides what is visible.
  const walkSig = `${activeOrgId ?? ''}|${status}`
  const [walk, setWalk] = useState<WalkState>({ ...EMPTY_WALK, sig: walkSig })

  const firstData = inbox.data
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- a refetched page 1 starts a new walk; the reset belongs to the data, not to a render
    setWalk({ ...EMPTY_WALK, sig: walkSig, cursor: firstData?.nextCursor ?? null })
  }, [firstData, walkSig])

  // Only the CURRENT walk's state reaches the screen.
  const isCurrent = walk.sig === walkSig
  const extraItems = isCurrent ? walk.extra : EMPTY_WALK.extra
  const walkCursor = isCurrent ? walk.cursor : (firstData?.nextCursor ?? null)
  const moreErr = isCurrent ? walk.err : null
  const moreLoading = isCurrent && walk.loading

  const items = useMemo(
    () => [...(firstData?.inbox ?? []), ...extraItems],
    [firstData, extraItems],
  )
  const unreadCount = firstData?.unreadTotal ?? 0

  const loadMore = async () => {
    if (!activeOrgId || !walkCursor) return
    // The walk this page belongs to — captured at the click, so a response
    // that arrives after the walk moved on knows which inbox it serves.
    const sig = walkSig
    const cursor = walkCursor
    setWalk((prev) => (prev.sig === sig ? { ...prev, loading: true, err: null } : prev))
    try {
      const next = await fetchInbox(activeOrgId, {
        status,
        limit: INBOX_PAGE_SIZE,
        cursor,
      })
      setWalk((prev) => {
        // The walk moved on under us (an org switch or a status change): this
        // page belongs to an inbox that is no longer on screen. Dropping it
        // keeps ONE org's notices under ONE header and keeps the cursor from
        // advancing a walk that no longer exists.
        if (prev.sig !== sig) return prev
        return { ...prev, extra: [...prev.extra, ...next.inbox], cursor: next.nextCursor, loading: false }
      })
    } catch (e) {
      setWalk((prev) =>
        prev.sig === sig
          ? { ...prev, err: formatApiError(e, t('notifications.loadMoreFailed')), loading: false }
          : prev,
      )
    }
  }

  const invalidateInbox = () => {
    if (activeOrgId) void qc.invalidateQueries({ queryKey: notificationsKeys.all(activeOrgId) })
  }

  const markRead = useOrgMutation(
    (orgId, notificationId: string) => markNotificationRead(orgId, notificationId),
    { onSuccess: invalidateInbox },
  )
  const markAll = useOrgMutation((orgId) => markAllNotificationsRead(orgId), {
    onSuccess: invalidateInbox,
  })
  const archive = useOrgMutation(
    (orgId, notificationId: string) => archiveNotification(orgId, notificationId),
    { onSuccess: invalidateInbox },
  )

  if (guard.state !== 'ready') {
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader titleKey="notifications.title" descriptionKey="notifications.description" />
        </div>
        {guard.node}
      </BlueprintShell>
    )
  }

  const body = () => {
    if (inbox.isLoading) return <ListSkeleton count={3} />
    if (inbox.isError) {
      return (
        <ListError
          message={formatApiError(inbox.error, t('notifications.loadFailed'))}
          onRetry={() => void inbox.refetch()}
        />
      )
    }
    if (items.length === 0) {
      if (status !== 'all') {
        return (
          <ListEmpty
            variant="filtered"
            title={t('notifications.emptyFiltered')}
            onClearFilters={() => setStatus('all')}
          />
        )
      }
      return (
        <EmptyState
          illustration="generic"
          title={t('notifications.empty')}
          description={t('notifications.emptyDesc')}
        />
      )
    }
    return (
      <>
        <ul className="divide-y divide-enterprise-border" aria-label={t('notifications.listLabel')}>
          {items.map((item) => {
            const actionPath = notificationActionPath(item)
            const archived = item.archivedAt !== null
            const unread = item.readAt === null && !archived
            const relative = formatRelativeTimeLocale(item.createdAt, locale)
            return (
              <li key={item.id} className="space-y-2 px-4 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  {unread ? (
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full bg-enterprise-indigo"
                    />
                  ) : null}
                  <span className="min-w-0 flex-1 text-section text-enterprise-text">
                    {item.title}
                  </span>
                  <Badge variant={unread ? 'info' : 'secondary'}>
                    {archived
                      ? t('notifications.filters.archived')
                      : unread
                        ? t('notifications.unread')
                        : t('notifications.read')}
                  </Badge>
                </div>
                <p className="whitespace-pre-wrap text-xs leading-5 text-enterprise-muted">{item.body}</p>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-xs text-enterprise-subtle" title={relative.title}>
                    {relative.label}
                  </span>
                  {actionPath ? (
                    <Link
                      to={actionPath}
                      className="inline-flex min-h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 font-mono text-xs text-enterprise-text hover:bg-enterprise-raised hover:border-enterprise-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                    >
                      {t('notifications.openAction')}
                    </Link>
                  ) : null}
                  {unread ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      loading={markRead.isPending && markRead.variables === item.id}
                      onClick={() => markRead.mutate(item.id)}
                    >
                      {t('notifications.markRead')}
                    </Button>
                  ) : null}
                  {!archived ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      loading={archive.isPending && archive.variables === item.id}
                      onClick={() => archive.mutate(item.id)}
                    >
                      {t('notifications.archive')}
                    </Button>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
        {moreErr || walkCursor ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-enterprise-border bg-enterprise-raised px-4 py-2">
            <span className="font-mono text-xs text-enterprise-muted">
              {t('notifications.unreadCount', { count: unreadCount })}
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
                {moreLoading ? t('notifications.loadingMore') : t('notifications.loadMore')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </>
    )
  }

  const actionError = markAll.isError
    ? formatApiError(markAll.error, t('notifications.markAllReadFailed'))
    : archive.isError
      ? formatApiError(archive.error, t('notifications.archiveFailed'))
      : markRead.isError
        ? formatApiError(markRead.error, t('notifications.markReadFailed'))
        : null

  return (
    <BlueprintShell>
      <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
        <PageHeader
          titleKey="notifications.title"
          descriptionKey="notifications.description"
          actions={
            <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">
              {t('notifications.count', { count: items.length })}
            </Badge>
          }
        />
      </div>
      <div className="flex flex-wrap items-center gap-2 border-b border-enterprise-border bg-enterprise-bg px-4 py-3">
        <div className="flex items-center gap-1" role="group" aria-label={t('notifications.filters.label')}>
          {(['all', 'unread', 'read', 'archived'] as const).map((s) => (
            <Button
              key={s}
              type="button"
              variant={status === s ? 'secondary' : 'ghost'}
              size="sm"
              aria-pressed={status === s}
              onClick={() => setStatus(s)}
            >
              {t(`notifications.filters.${s}`)}
            </Button>
          ))}
        </div>
        <span className="font-mono text-xs text-enterprise-muted">
          {t('notifications.unreadCount', { count: unreadCount })}
        </span>
        {unreadCount > 0 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={markAll.isPending}
            onClick={() => markAll.mutate()}
          >
            {t('notifications.markAllRead')}
          </Button>
        ) : null}
        {actionError ? (
          <span className="text-xs text-enterprise-danger" role="alert">
            {actionError}
          </span>
        ) : null}
      </div>
      {body()}
    </BlueprintShell>
  )
}
