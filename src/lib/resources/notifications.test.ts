import { describe, expect, it } from 'vitest'
import { notificationActionPath, notificationsKeys, parseInboxStatus, type Notification } from './notifications'

function item(data: Record<string, unknown> | null): Notification {
  return {
    id: 'ntf_1',
    orgId: 'org_1',
    userId: 'usr_1',
    eventType: 'billing.pool_reminder',
    sourceModule: 'contract-settlement',
    sourceId: 'pool-reminder:1',
    category: 'system',
    priority: 'high',
    title: 'Top up ¥19.00 to cover the next billing cycle',
    body: '…',
    data,
    actorId: null,
    locale: null,
    readAt: null,
    archivedAt: null,
    failedAt: null,
    expiresAt: null,
    createdAt: '2026-09-25T00:00:00.000Z',
  }
}

describe('parseInboxStatus', () => {
  it('accepts every filter the page offers, read included', () => {
    expect(parseInboxStatus('unread')).toBe('unread')
    expect(parseInboxStatus('read')).toBe('read')
    expect(parseInboxStatus('archived')).toBe('archived')
    expect(parseInboxStatus('all')).toBe('all')
  })

  it('falls back to all for a missing or unknown status', () => {
    expect(parseInboxStatus(null)).toBe('all')
    expect(parseInboxStatus('')).toBe('all')
    expect(parseInboxStatus('everything')).toBe('all')
  })
})

describe('notificationsKeys.inbox', () => {
  it('separates cache entries by limit so a limit=1 badge never truncates the page list', () => {
    expect(notificationsKeys.inbox('unread', 1)('org-1')).not.toEqual(
      notificationsKeys.inbox('unread', 50)('org-1'),
    )
    expect(notificationsKeys.inbox('unread', 50)('org-1')).toEqual(
      notificationsKeys.inbox('unread', 50)('org-1'),
    )
    expect(notificationsKeys.inbox('read', 50)('org-1')).not.toEqual(
      notificationsKeys.inbox('unread', 50)('org-1'),
    )
  })

  it('stays under the org-wide prefix so invalidating all refreshes every inbox page', () => {
    const all = notificationsKeys.all('org-1')
    for (const key of [
      notificationsKeys.inbox('unread', 1)('org-1'),
      notificationsKeys.inbox('unread', 50)('org-1'),
      notificationsKeys.inbox('read', 50)('org-1'),
      notificationsKeys.inbox('archived', 50)('org-1'),
    ]) {
      expect(key.slice(0, all.length)).toEqual([...all])
    }
  })
})

describe('notificationActionPath', () => {
  it('passes a console-relative path through untouched (query pre-fill included)', () => {
    expect(notificationActionPath(item({ actionUrl: '/billing?topup=19.00' }))).toBe('/billing?topup=19.00')
    expect(notificationActionPath(item({ actionUrl: '/contracts' }))).toBe('/contracts')
  })

  it('refuses to link off-origin — absolute and protocol-relative targets are dropped', () => {
    expect(notificationActionPath(item({ actionUrl: 'https://evil.example/steal' }))).toBeNull()
    expect(notificationActionPath(item({ actionUrl: '//evil.example/steal' }))).toBeNull()
    expect(notificationActionPath(item({ actionUrl: 'javascript:alert(1)' }))).toBeNull()
    expect(notificationActionPath(item({ actionUrl: 'billing' }))).toBeNull()
  })

  it('refuses the backslash disguise — a browser reads /\\host as //host', () => {
    expect(notificationActionPath(item({ actionUrl: '/\\evil.example' }))).toBeNull()
    expect(notificationActionPath(item({ actionUrl: '/billing\\..\\evil' }))).toBeNull()
    expect(notificationActionPath(item({ actionUrl: '/\t/billing' }))).toBeNull()
    expect(notificationActionPath(item({ actionUrl: '/bill\ning' }))).toBeNull()
  })

  it('a notice with no action, or a malformed one, renders as copy only', () => {
    expect(notificationActionPath(item(null))).toBeNull()
    expect(notificationActionPath(item({}))).toBeNull()
    expect(notificationActionPath(item({ actionUrl: 42 }))).toBeNull()
    expect(notificationActionPath(item({ actionUrl: '   ' }))).toBeNull()
    expect(notificationActionPath(item({ shortfallCents: 1900 }))).toBeNull()
  })
})
