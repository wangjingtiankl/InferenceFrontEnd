import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { ListEmpty, ListError, ListSkeleton } from '@/components/ui/list-row'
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

const INBOX_PAGE_SIZE = 50

const NO_EXTRA: Notification[] = []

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

  const [actionMsg, setActionMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  useEffect(() => {
    if (!actionMsg) return
    const timer = window.setTimeout(() => setActionMsg(null), 4000)
    return () => window.clearTimeout(timer)
  }, [actionMsg])
  const [searchParams, setSearchParams] = useSearchParams()
  const rawStatus = searchParams.get('status')
  const status: InboxStatus = rawStatus === 'unread' || rawStatus === 'archived' ? rawStatus : 'all'
  const setStatus = (nextStatus: InboxStatus) => {
    const next = new URLSearchParams(searchParams)
    if (nextStatus === 'all') next.delete('status')
    else next.set('status', nextStatus)
    setSearchParams(next, { replace: true })
  }
  const inbox = useOrgQuery(notificationsKeys.inbox(status), (orgId) =>
    fetchInbox(orgId, { status, limit: INBOX_PAGE_SIZE }),
  )

  const sig = walkSig(activeOrgId, status)
  const [walk, setWalk] = useState<WalkState<Notification>>(startWalk<Notification>(sig))

  const firstData = inbox.data
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- a refetched page 1 starts a new walk; the reset belongs to the data, not to a render
    setWalk(startWalk<Notification>(sig, firstData?.nextCursor ?? null))
  }, [firstData, sig])

  const isCurrent = isCurrentWalk(walk, sig)
  const extraItems = isCurrent ? walk.extra : NO_EXTRA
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
    const responseSig = sig
    const cursor = walkCursor
    setWalk((prev) => beginWalkLoad(prev, responseSig))
    try {
      const next = await fetchInbox(activeOrgId, {
        status,
        limit: INBOX_PAGE_SIZE,
        cursor,
      })
      setWalk((prev) => {
        return appendWalkPage(prev, responseSig, next.inbox, next.nextCursor)
      })
    } catch (e) {
      setWalk((prev) =>
        failWalkLoad(prev, responseSig, formatApiError(e, t('notifications.loadMoreFailed'))),
      )
    }
  }

  const invalidateInbox = () => {
    if (activeOrgId) void qc.invalidateQueries({ queryKey: notificationsKeys.all(activeOrgId) })
  }

  const markRead = useOrgMutation(
    (orgId, notificationId: string) => markNotificationRead(orgId, notificationId),
    {
      onSuccess: invalidateInbox,
      onError: (e) => setActionMsg({ kind: 'err', text: formatApiError(e, t('common.failed')) }),
    },
  )
  const markAll = useOrgMutation((orgId) => markAllNotificationsRead(orgId), {
    onSuccess: () => {
      invalidateInbox()
      setActionMsg({ kind: 'ok', text: t('notifications.toast.allRead') })
    },
    onError: (e) => setActionMsg({ kind: 'err', text: formatApiError(e, t('common.failed')) }),
  })
  const archive = useOrgMutation(
    (orgId, notificationId: string) => archiveNotification(orgId, notificationId),
    {
      onSuccess: () => {
        invalidateInbox()
        setActionMsg({ kind: 'ok', text: t('notifications.toast.archived') })
      },
      onError: (e) => setActionMsg({ kind: 'err', text: formatApiError(e, t('common.failed')) }),
    },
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
      {actionMsg ? (
        <div role={actionMsg.kind === 'err' ? 'alert' : 'status'} className={`flex items-center justify-between gap-2 border-b border-enterprise-border px-4 py-2 text-xs ${actionMsg.kind === 'err' ? 'bg-enterprise-danger/10 text-enterprise-danger' : 'bg-enterprise-indigo/10 text-enterprise-indigo'}`}>
          <span>{actionMsg.text}</span>
          <button
            type="button"
            onClick={() => setActionMsg(null)}
            aria-label={t('common.close')}
            className="shrink-0 px-1 text-xs opacity-70 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            ×
          </button>
        </div>
      ) : null}
      {body()}
    </BlueprintShell>
  )
}
