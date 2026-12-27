import { afterEach, describe, expect, it, vi } from 'vitest'
import { curatedImportSource, dedicatedCatalogKeys, fetchDedicatedModels } from '@/lib/resources/dedicatedCatalog'
import { mockFetchJson } from '@/test/fetch-stub'

const ENTRY = {
  modelKey: 'qwen/qwen2.5-7b-instruct',
  revision: 'abc123',
  sources: ['dedicated'],
  requireShelf: true,
  onShelf: false,
  shelfDcCount: 0,
  engine: 'vllm',
  quantization: 'awq',
  maxModelLen: 131072,
  badge: 'dedicated',
  verifiedSingleStreamTps: 58.4,
}

describe('resources/dedicatedCatalog', () => {
  const origFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = origFetch
    vi.restoreAllMocks()
  })

  it('exposes stable org-scoped query keys', () => {
    expect(dedicatedCatalogKeys.all('org1')).toEqual(['dedicated-models', 'org1'])
    expect(dedicatedCatalogKeys.list('org1')).toEqual(['dedicated-models', 'org1', 'list'])
    expect(dedicatedCatalogKeys.list(null)).toEqual(['dedicated-models', null, 'list'])
  })

  it('GETs /dedicated-models?orgId=… and digs data.models', async () => {
    const f = mockFetchJson({ success: true, data: { models: [ENTRY] } })
    globalThis.fetch = f as unknown as typeof fetch
    const res = await fetchDedicatedModels('org1')
    expect(f.mock.calls[0]![0]).toBe('/api/dedicated-models?orgId=org1')
    expect(res).toEqual([ENTRY])
  })

  it('resolves an empty catalog to an empty list', async () => {
    const f = mockFetchJson({ success: true, data: { models: [] } })
    globalThis.fetch = f as unknown as typeof fetch
    await expect(fetchDedicatedModels('org1')).resolves.toEqual([])
  })

  it('builds a ModelScope URL prefill source from the modelKey', () => {
    expect(curatedImportSource('qwen/qwen2.5-7b-instruct')).toBe(
      'https://modelscope.cn/models/qwen/qwen2.5-7b-instruct',
    )
  })

  it('rejects traversal/blank/whitespace segments and percent-encodes special characters per segment', () => {
    expect(curatedImportSource('../etc/passwd')).toBe('')
    expect(curatedImportSource('owner/../repo')).toBe('')
    expect(curatedImportSource('owner/./repo')).toBe('')
    expect(curatedImportSource('/owner/repo')).toBe('')
    expect(curatedImportSource('owner//repo')).toBe('')
    expect(curatedImportSource('owner/re po')).toBe('')
    expect(curatedImportSource('owner/repo\u0001x')).toBe('')
    expect(curatedImportSource('')).toBe('')
    expect(curatedImportSource('owner/re?po#x')).toBe('https://modelscope.cn/models/owner/re%3Fpo%23x')
    expect(curatedImportSource('own-er/re_po.1')).toBe('https://modelscope.cn/models/own-er/re_po.1')
  })
})
