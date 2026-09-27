import { useState } from 'react'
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
  fetchInbox,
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
 *  notices and keeps the console's single-shot read honest (the hub's cursor
 *  is returned but the inbox page does not walk it — see the page note). */
const INBOX_PAGE_SIZE = 50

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

  const markRead = useOrgMutation(
    (orgId, notificationId: string) => markNotificationRead(orgId, notificationId),
    {
      onSuccess: () => {
        if (activeOrgId) void qc.invalidateQueries({ queryKey: notificationsKeys.all(activeOrgId) })
      },
    },
  )

  if (guard.state !== 'ready') {
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader titleKey="notifications.title" descriptionKey="notifications.description" />
        </div>
        <div className="px-4 py-6">{guard.node}</div>
      </BlueprintShell>
    )
  }

  const items: Notification[] = inbox.data?.inbox ?? []
  // 未读计数用服务端 unreadTotal — 组织级真实未读数，不受当前 status 筛选/分页窗口影响。
  const unreadCount = inbox.data?.unreadTotal ?? 0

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
      <ul className="divide-y divide-enterprise-border" aria-label={t('notifications.listLabel')}>
        {items.map((item) => {
          const actionPath = notificationActionPath(item)
          const unread = item.readAt === null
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
                <span className="min-w-0 flex-1 text-sm font-semibold tracking-tight text-enterprise-text">
                  {item.title}
                </span>
                <Badge variant={unread ? 'info' : 'secondary'}>
                  {unread ? t('notifications.unread') : t('notifications.read')}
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
              </div>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <BlueprintShell>
      <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
        <PageHeader
          titleKey="notifications.title"
          descriptionKey="notifications.description"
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
        {markRead.isError ? (
          <span className="text-xs text-enterprise-danger" role="alert">
            {formatApiError(markRead.error, t('notifications.markReadFailed'))}
          </span>
        ) : null}
      </div>
      {body()}
    </BlueprintShell>
  )
}
