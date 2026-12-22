import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createDedicatedProfile,
  dedicatedProfilesKeys,
  deleteDedicatedProfile,
  fetchDedicatedProfile,
  fetchDedicatedProfiles,
  patchDedicatedProfile,
  replaceDedicatedProfile,
} from './dedicatedProfiles'
import { mockFetchJson } from '@/test/fetch-stub'

const PROFILE = {
  id: 'dp_1',
  modelKey: 'qwen/qwen3.8-0.6b-instruct',
  revision: null,
  gpuType: null,
  engine: 'vllm' as const,
  requireShelf: true,
  extra: {},
  dedicatedTier: 'dedicated-pro',
  verifiedSingleStreamTps: 128,
}

describe('resources/dedicatedProfiles', () => {
  const origFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = origFetch
    vi.restoreAllMocks()
  })

  it('exposes stable query keys', () => {
    expect(dedicatedProfilesKeys.all).toEqual(['admin', 'dedicated-model-profiles'])
    expect(dedicatedProfilesKeys.detail('dp_1')).toEqual(['admin', 'dedicated-model-profiles', 'dp_1'])
  })

  it('lists and fetches dedicated profiles', async () => {
    const f = mockFetchJson({ success: true, data: { profiles: [PROFILE] } })
    globalThis.fetch = f as unknown as typeof fetch

    const list = await fetchDedicatedProfiles()
    expect(f.mock.calls[0]![0]).toBe('/api/admin/dedicated-model-profiles')
    expect(list).toEqual([PROFILE])

    const f2 = mockFetchJson({ success: true, data: { profile: PROFILE } })
    globalThis.fetch = f2 as unknown as typeof fetch
    const one = await fetchDedicatedProfile('dp_1')
    expect(f2.mock.calls[0]![0]).toBe('/api/admin/dedicated-model-profiles/dp_1')
    expect(one).toEqual(PROFILE)
  })

  it('creates, replaces, patches, and deletes a dedicated profile', async () => {
    const fCreate = mockFetchJson({ success: true, data: { profile: PROFILE } }, { status: 201 })
    globalThis.fetch = fCreate as unknown as typeof fetch
    await createDedicatedProfile({
      modelKey: PROFILE.modelKey,
      revision: null,
      gpuType: null,
      engine: 'vllm',
      extra: {},
      requireShelf: true,
    })
    expect(fCreate.mock.calls[0]![0]).toBe('/api/admin/dedicated-model-profiles')
    expect((fCreate.mock.calls[0]![1] as RequestInit).method).toBe('POST')

    const fPut = mockFetchJson({ success: true, data: { profile: PROFILE } })
    globalThis.fetch = fPut as unknown as typeof fetch
    await replaceDedicatedProfile('dp_1', {
      modelKey: PROFILE.modelKey,
      revision: null,
      gpuType: null,
      engine: 'vllm',
      extra: {},
      requireShelf: false,
    })
    expect(fPut.mock.calls[0]![0]).toBe('/api/admin/dedicated-model-profiles/dp_1')
    expect((fPut.mock.calls[0]![1] as RequestInit).method).toBe('PUT')

    const fPatch = mockFetchJson({ success: true, data: { profile: PROFILE } })
    globalThis.fetch = fPatch as unknown as typeof fetch
    await patchDedicatedProfile('dp_1', { requireShelf: false })
    expect((fPatch.mock.calls[0]![1] as RequestInit).method).toBe('PATCH')

    const fDel = mockFetchJson({ success: true, data: { deleted: true } })
    globalThis.fetch = fDel as unknown as typeof fetch
    await deleteDedicatedProfile('dp_1')
    expect((fDel.mock.calls[0]![1] as RequestInit).method).toBe('DELETE')
  })
})
