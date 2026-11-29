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
      { page: 1, pageSize: 100 },
      { page: 2, pageSize: 100 },
      { page: 3, pageSize: 100 },
    ])
  })

  it('needs one page per walk when total fits in a single page (including exact 100 boundary)', async () => {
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
    expect(fetchSpy).toHaveBeenCalledTimes(2)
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
    expect(fetchSpy).toHaveBeenCalledTimes(6)
  })

  it('retries from the first page when a concurrent deletion shifts later pages', async () => {
    const m1 = makeMember(1)
    const m2 = makeMember(2)
    const m3 = makeMember(3)
    const m4 = makeMember(4)
    let members = [m1, m2, m3, m4]
    const requestedPages: number[] = []

    stubFetch([
      [
        '/api/orgs/org-shift/members',
        (_body, url) => {
          const page = Number(new URL(url, 'http://localhost').searchParams.get('page') ?? '1')
          requestedPages.push(page)
          const response = stubResponse({
            success: true,
            data: { members: members.slice((page - 1) * 2, page * 2) },
            meta: { page, pageSize: 2, total: members.length },
          })
          if (requestedPages.length === 1) members = [m2, m3, m4]
          return response
        },
      ],
    ])

    const result = await fetchOrgMembers('org-shift')

    expect(result.map((member) => member.userId)).toEqual(['usr_0002', 'usr_0003', 'usr_0004'])
    expect(requestedPages).toEqual([1, 2, 1, 2, 1, 2])
  })

  it('revalidates the complete result when membership changes without changing total', async () => {
    const m0 = makeMember(0)
    const m1 = makeMember(1)
    const m2 = makeMember(2)
    const m3 = makeMember(3)
    let members = [m1, m2, m3]
    let call = 0

    stubFetch([
      [
        '/api/orgs/org-same-total/members',
        (_body, url) => {
          const page = Number(new URL(url, 'http://localhost').searchParams.get('page') ?? '1')
          call++
          const response = stubResponse({
            success: true,
            data: { members: members.slice((page - 1) * 2, page * 2) },
            meta: { page, pageSize: 2, total: members.length },
          })
          if (call === 1) members = [m0, m2, m3]
          return response
        },
      ],
    ])

    const result = await fetchOrgMembers('org-same-total')

    expect(result.map((member) => member.userId)).toEqual(['usr_0000', 'usr_0002', 'usr_0003'])
    expect(call).toBe(8)
  })

  it('accepts a stable member set when the backend reorders tied rows between walks', async () => {
    const m1 = makeMember(1)
    const m2 = makeMember(2)
    const m3 = makeMember(3)
    let call = 0

    stubFetch([
      [
        '/api/orgs/org-tied/members',
        (_body, url) => {
          const page = Number(new URL(url, 'http://localhost').searchParams.get('page') ?? '1')
          call++
          const members = call <= 2 ? [m1, m2, m3] : [m2, m1, m3]
          return stubResponse({
            success: true,
            data: { members: members.slice((page - 1) * 2, page * 2) },
            meta: { page, pageSize: 2, total: 3 },
          })
        },
      ],
    ])

    const result = await fetchOrgMembers('org-tied')

    expect(result.map((member) => member.userId)).toEqual(['usr_0002', 'usr_0001', 'usr_0003'])
    expect(call).toBe(4)
  })

  it('fails visibly instead of deduplicating a persistently shifting page walk', async () => {
    const m1 = makeMember(1)
    const m2 = makeMember(2)
    const m3 = makeMember(3)
    let call = 0

    stubFetch([
      [
        '/api/orgs/org-stuck/members',
        () => {
          call++
          return stubResponse({
            success: true,
            data: { members: call % 2 === 1 ? [m1, m2] : [m2, m3] },
            meta: { page: call % 2 === 1 ? 1 : 2, pageSize: 2, total: 3 },
          })
        },
      ],
    ])

    await expect(fetchOrgMembers('org-stuck')).rejects.toThrow(/changed while loading/)
    expect(call).toBe(6)
  })

  it('rejects a total that exceeds the page safety limit before walking it', async () => {
    const fetchSpy = stubFetch([
      [
        '/api/orgs/org-too-large/members',
        () =>
          stubResponse({
            success: true,
            data: { members: [] },
            meta: { page: 1, pageSize: 100, total: 100_001 },
          }),
      ],
    ])

    await expect(fetchOrgMembers('org-too-large')).rejects.toThrow(/1000-page safety limit/)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('falls back to partial-page termination when envelope meta is omitted', async () => {
    const page1 = Array.from({ length: 100 }, (_, i) => makeMember(i + 1))
    const page2 = Array.from({ length: 12 }, (_, i) => makeMember(101 + i))
    const fetchSpy = stubFetch([
      [
        '/api/orgs/org-no-meta/members',
        (_body, url) => {
          const page = Number(new URL(url, 'http://localhost').searchParams.get('page') ?? '1')
          return stubResponse({
            success: true,
            data: { members: page === 1 ? page1 : page2 },
          })
        },
      ],
    ])

    const result = await fetchOrgMembers('org-no-meta')

    expect(result).toHaveLength(112)
    expect(fetchSpy).toHaveBeenCalledTimes(4)
  })
})
