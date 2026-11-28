// Org members resource — guards issue #85: fetchOrgMembers must walk every
// page via apiFetchWithMeta so organizations with >100 members are never
// silently truncated at page 1.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchOrgMembers } from '@/lib/resources/members'
import { stubFetch, stubResponse } from '@/test/fetch-stub'
import type { OrgMember } from '@/types/api'

function makeMember(index: number): OrgMember {
  const id = `usr_${String(index).padStart(4, '0')}`
  return {
    userId: id,
    role: index === 1 ? 'owner' : 'member',
    joinedAt: '2026-01-01T00:00:00.000Z',
    user: { id, name: `Member ${index}`, email: `m${index}@example.com`, avatarUrl: null },
  }
}

describe('fetchOrgMembers — multi-page member retrieval (#85)', () => {
  const origFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = origFetch
    vi.restoreAllMocks()
  })

  it('retrieves every member across multiple pages for an org with >100 members', async () => {
    const allMembers = Array.from({ length: 235 }, (_, i) => makeMember(i + 1))
    const requestedPages: Array<{ page: number; pageSize: number }> = []

    stubFetch([
      [
        '/api/orgs/org-big/members',
        (_body, url) => {
          const parsed = new URL(url, 'http://localhost')
          const page = Number(parsed.searchParams.get('page') ?? '1')
          const pageSize = Number(parsed.searchParams.get('pageSize') ?? '20')
          requestedPages.push({ page, pageSize })
          const slice = allMembers.slice((page - 1) * pageSize, page * pageSize)
          return stubResponse({
            success: true,
            data: { members: slice },
            meta: { page, pageSize, total: allMembers.length },
          })
        },
      ],
    ])

    const result = await fetchOrgMembers('org-big')

    expect(result).toHaveLength(235)
    expect(result[0]?.userId).toBe('usr_0001')
    expect(result[99]?.userId).toBe('usr_0100')
    expect(result[100]?.userId).toBe('usr_0101')
    expect(result[234]?.userId).toBe('usr_0235')
    expect(requestedPages).toEqual([
      { page: 1, pageSize: 100 },
      { page: 2, pageSize: 100 },
      { page: 3, pageSize: 100 },
    ])
  })

  it('stops after one request when total fits in a single page (including exact 100 boundary)', async () => {
    const exact100 = Array.from({ length: 100 }, (_, i) => makeMember(i + 1))
    const fetchSpy = stubFetch([
      [
        '/api/orgs/org-100/members',
        () =>
          stubResponse({
            success: true,
            data: { members: exact100 },
            meta: { page: 1, pageSize: 100, total: 100 },
          }),
      ],
    ])

    const result = await fetchOrgMembers('org-100')

    expect(result).toHaveLength(100)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('honors a smaller server-enforced pageSize from envelope meta', async () => {
    const allMembers = Array.from({ length: 120 }, (_, i) => makeMember(i + 1))
    const fetchSpy = stubFetch([
      [
        '/api/orgs/org-capped/members',
        (_body, url) => {
          const parsed = new URL(url, 'http://localhost')
          const page = Number(parsed.searchParams.get('page') ?? '1')
          const pageSize = 50
          const slice = allMembers.slice((page - 1) * pageSize, page * pageSize)
          return stubResponse({
            success: true,
            data: { members: slice },
            meta: { page, pageSize, total: allMembers.length },
          })
        },
      ],
    ])

    const result = await fetchOrgMembers('org-capped')

    expect(result).toHaveLength(120)
    expect(fetchSpy).toHaveBeenCalledTimes(3)
  })

  it('deduplicates members shifted across page boundaries during concurrent writes', async () => {
    const m1 = makeMember(1)
    const m2 = makeMember(2)
    const m3 = makeMember(3)
    let call = 0

    stubFetch([
      [
        '/api/orgs/org-shift/members',
        () => {
          call++
          if (call === 1) {
            return stubResponse({
              success: true,
              data: { members: [m1, m2] },
              meta: { page: 1, pageSize: 2, total: 3 },
            })
          }
          return stubResponse({
            success: true,
            data: { members: [m2, m3] },
            meta: { page: 2, pageSize: 2, total: 3 },
          })
        },
      ],
    ])

    const result = await fetchOrgMembers('org-shift')
    expect(result.map((m) => m.userId)).toEqual(['usr_0001', 'usr_0002', 'usr_0003'])
  })

  it('falls back to partial-page termination when envelope meta is omitted', async () => {
    const page1 = Array.from({ length: 100 }, (_, i) => makeMember(i + 1))
    const page2 = Array.from({ length: 12 }, (_, i) => makeMember(101 + i))
    let call = 0

    const fetchSpy = stubFetch([
      [
        '/api/orgs/org-no-meta/members',
        () => {
          call++
          return stubResponse({
            success: true,
            data: { members: call === 1 ? page1 : page2 },
          })
        },
      ],
    ])

    const result = await fetchOrgMembers('org-no-meta')

    expect(result).toHaveLength(112)
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })
})
