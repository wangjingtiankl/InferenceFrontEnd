import { apiFetch } from '@/lib/api'
import { toConsolePath } from '@/lib/consolePath'
import type { components } from '@/types/openapi'

export type Notification = components['schemas']['Notification']

export type InboxStatus = 'unread' | 'read' | 'archived' | 'all'

export interface InboxPage {
  inbox: Notification[]
  nextCursor: string | null
  unreadTotal: number
}

export type NotificationReadWire = { read: true }
export type NotificationsReadAllWire = { read: number }
export type NotificationArchiveWire = { archived: number }

export const notificationsKeys = {
  all: (orgId: string | null) => ['notifications', orgId] as const,
  inbox: (status: InboxStatus, limit?: number) => (orgId: string | null) =>
    ['notifications', orgId, 'inbox', status, limit ?? 'page'] as const,
}

export function parseInboxStatus(raw: string | null): InboxStatus {
  return raw === 'unread' || raw === 'read' || raw === 'archived' ? raw : 'all'
}

export function fetchInbox(
  orgId: string,
  params?: { status?: InboxStatus; limit?: number; cursor?: string },
): Promise<InboxPage> {
  return apiFetch<InboxPage>('/notifications/inbox', { orgId, params })
}

export function markNotificationRead(orgId: string, notificationId: string): Promise<NotificationReadWire> {
  return apiFetch<NotificationReadWire>(`/notifications/inbox/${encodeURIComponent(notificationId)}/read`, {
    method: 'POST',
    orgId,
  })
}

export function markAllNotificationsRead(orgId: string): Promise<NotificationsReadAllWire> {
  return apiFetch<NotificationsReadAllWire>('/notifications/inbox/read-all', { method: 'POST', orgId })
}

export function archiveNotification(orgId: string, notificationId: string): Promise<NotificationArchiveWire> {
  return apiFetch<NotificationArchiveWire>(
    `/notifications/inbox/${encodeURIComponent(notificationId)}/archive`,
    { method: 'POST', orgId },
  )
}

export function notificationActionPath(item: Notification): string | null {
  return toConsolePath(item.data?.['actionUrl'])
}
