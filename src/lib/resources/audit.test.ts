// audit resource — the query contract of GET /audit/entries.
//
// What is pinned here:
//  1. the cache key (the repo's [domain, orgId, leaf, ...params] dialect) —
//     two filter sets must never share a cache entry, and orgId sits at
//     index 1 so `auditKeys.all(orgId)` prefix-invalidates the domain;
//  2. the request the resource makes — the filters, the limit and the keyset
//     cursor reach the wire, and the empty ones do not.
//
// The ENVELOPE rule itself (a bare body passes through, a {success,data}
// layer is consumed and the walk stops there) is owned by transport.ts and
// pinned in src/lib/transport.contract.test.ts — the resource never branches
// on the dialect, so it does not re-pin it here.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { auditKeys, fetchAuditEntries } from './audit'

function mockFetchJson(json: unknown) {
  return vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    headers: { get: (name: string) => (name.toLowerCase() === 'content-type' ? 'application/json' : null) },
    json: async () => json,
  } as unknown as Response)
}

const entry = {
  id: '01JAUDIT0000000000000000001',
  orgId: 'org1',
  actorId: 'usr1',
  action: 'POST /deployments',
  resourceType: 'deployments',
  resourceId: null,
  details: { path: '/api/deployments', params: {}, status: 201, ms: 42 },
  createdAt: '2026-10-01T00:00:00.000Z',
}

describe('resources/audit — key factory', () => {
  it('keeps the repo dialect: orgId sits at index 1 so the domain prefix-invalidates', () => {
    // The property that matters is the PREFIX: `auditKeys.all(orgId)` must be
    // a prefix of every entries key, so invalidating the org invalidates
    // every filter set under it.
    const all = auditKeys.all('org1')
    expect(all[0]).toBe('audit')
    expect(all[1]).toBe('org1')
    expect(auditKeys.entries({ action: 'member.*' })('org1').slice(0, 2)).toEqual(all)
    expect(auditKeys.entries({})('org1').slice(0, 2)).toEqual(all)
  })

  it('separates filter sets — two filters are two cache entries', () => {
    const a = auditKeys.entries({ action: 'member.*' })('org1')
    const b = auditKeys.entries({ action: 'member.added' })('org1')
    const c = auditKeys.entries({})('org1')
    expect(a).not.toEqual(b)
    expect(a).not.toEqual(c)
    expect(a[0]).toBe('audit')
    expect(a[1]).toBe('org1')
  })
})

describe('resources/audit — fetchAuditEntries', () => {
  const origFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = origFetch
    vi.restoreAllMocks()
  })

  it('sends orgId + every filter + the keyset cursor, and returns the peeled page', async () => {
    const f = mockFetchJson({ success: true, data: { entries: [entry], total: 1, nextCursor: null } })
    globalThis.fetch = f as unknown as typeof fetch

    const page = await fetchAuditEntries(
      'org1',
      {
        action: 'member.*',
        resourceType: 'member',
        actorId: 'usr1',
        after: '2026-10-01T00:00:00.000Z',
        before: '2026-10-02T23:59:59.999Z',
      },
      { limit: 50, cursor: '01JAUDIT0000000000000000001' },
    )

    const url = new URL(String(f.mock.calls[0]![0]), 'http://x')
    expect(url.pathname).toBe('/api/audit/entries')
    expect(url.searchParams.get('orgId')).toBe('org1')
    expect(url.searchParams.get('action')).toBe('member.*')
    expect(url.searchParams.get('resourceType')).toBe('member')
    expect(url.searchParams.get('actorId')).toBe('usr1')
    expect(url.searchParams.get('after')).toBe('2026-10-01T00:00:00.000Z')
    expect(url.searchParams.get('before')).toBe('2026-10-02T23:59:59.999Z')
    expect(url.searchParams.get('limit')).toBe('50')
    expect(url.searchParams.get('cursor')).toBe('01JAUDIT0000000000000000001')

    expect(page.entries).toHaveLength(1)
    expect(page.total).toBe(1)
    expect(page.nextCursor).toBeNull()
  })

  it('drops the empty filters — the wire sees no blank query params', async () => {
    const f = mockFetchJson({ entries: [], nextCursor: null })
    globalThis.fetch = f as unknown as typeof fetch

    await fetchAuditEntries('org1', { action: '', resourceType: '', actorId: '' })

    const url = new URL(String(f.mock.calls[0]![0]), 'http://x')
    expect([...url.searchParams.keys()]).toEqual(['orgId'])
  })
})
