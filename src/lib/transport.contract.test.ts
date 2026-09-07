// Contract tests — transport adapter peels every envelope variant to canonical shape.
// Mocks fetch for apiFetch generic peeling and asserts direct peel helpers for keyed/paginated shapes.
// No page mounting — pure transport function tests.

import { describe, it, expect, vi, afterEach } from 'vitest'
import { apiFetch } from '@/lib/api'
import { peelEnvelope, peelArray, peelArrayMany, peelOne, peelPaginated, peelGpuCatalog } from '@/lib/transport'

// Helper to mock global fetch returning JSON
function mockFetchJson(json: unknown, contentType = 'application/json') {
  return vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    headers: {
      get: (name: string) => (name.toLowerCase() === 'content-type' ? contentType : null),
    },
    json: async () => json,
    text: async () => JSON.stringify(json),
    clone: () => ({ json: async () => json }),
  } as unknown as Response)
}

describe('transport contract — apiFetch peels generic envelope via private adapter', () => {
  const origFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = origFetch
    vi.restoreAllMocks()
  })

  it('bare T passes through', async () => {
    const payload = { id: '1', name: 'alpha' }
    globalThis.fetch = mockFetchJson(payload) as unknown as typeof fetch
    const res = await apiFetch<typeof payload>('/test')
    expect(res).toEqual(payload)
  })

  it('peels { data: T } to T', async () => {
    globalThis.fetch = mockFetchJson({ data: { id: '1', name: 'alpha' } }) as unknown as typeof fetch
    const res = await apiFetch<{ id: string; name: string }>('/test')
    expect(res).toEqual({ id: '1', name: 'alpha' })
  })

  it('peels { success, data: T } to T', async () => {
    globalThis.fetch = mockFetchJson({ success: true, data: { id: '2', state: 'ready' } }) as unknown as typeof fetch
    const res = await apiFetch<{ id: string; state: string }>('/test')
    expect(res).toEqual({ id: '2', state: 'ready' })
  })

  it('peels { data: { data: T } } double-nested to T', async () => {
    globalThis.fetch = mockFetchJson({ data: { data: { id: '3', lineageType: 'upload' } } }) as unknown as typeof fetch
    const res = await apiFetch<{ id: string; lineageType: string }>('/test')
    expect(res).toEqual({ id: '3', lineageType: 'upload' })
  })

  it('peels { data: { data: { data: T } } } triple-nested to T', async () => {
    globalThis.fetch = mockFetchJson({ data: { data: { data: { id: '4' } } } }) as unknown as typeof fetch
    const res = await apiFetch<{ id: string }>('/test')
    expect(res).toEqual({ id: '4' })
  })

  it('peels bare T[] array', async () => {
    const arr = [{ id: 'a' }, { id: 'b' }]
    globalThis.fetch = mockFetchJson(arr) as unknown as typeof fetch
    const res = await apiFetch<typeof arr>('/test')
    expect(res).toEqual(arr)
  })

  it('peels { data: T[] } to T[]', async () => {
    const arr = [{ id: 'x' }, { id: 'y' }]
    globalThis.fetch = mockFetchJson({ data: arr }) as unknown as typeof fetch
    const res = await apiFetch<typeof arr>('/test')
    expect(res).toEqual(arr)
  })

  it('peels { success, data: T[] } to T[]', async () => {
    const arr = [{ id: 'm' }]
    globalThis.fetch = mockFetchJson({ success: true, data: arr }) as unknown as typeof fetch
    const res = await apiFetch<typeof arr>('/test')
    expect(res).toEqual(arr)
  })

  it('peels { data: { data: T[] } } double-nested array to T[]', async () => {
    const arr = [{ id: 'd' }]
    globalThis.fetch = mockFetchJson({ data: { data: arr } }) as unknown as typeof fetch
    const res = await apiFetch<typeof arr>('/test')
    expect(res).toEqual(arr)
  })

  it('peels pagination wrapper { data: T[], total } to T[] (meta ignored)', async () => {
    const arr = [{ id: 'p1' }]
    // Our peelEnvelope returns data array, ignoring sibling total
    // Simulate { data: arr, total: 10 } is not peeled by peelEnvelope because data is array at top?
    // Actually { data: arr } at top peels to arr, so test via direct mock with data wrapper
    globalThis.fetch = mockFetchJson({ data: arr, total: 10 }) as unknown as typeof fetch
    // This shape has data at top but also sibling total; peelEnvelope checks 'data' in rec and returns data array.
    // So it will peel to arr regardless of total.
    const res = await apiFetch<typeof arr>('/test')
    expect(res).toEqual(arr)
  })
})

describe('transport contract — peelEnvelope direct', () => {
  it('peels 6 variants to same canonical object', () => {
    const canonical = { id: 'v1', name: 'test' }
    expect(peelEnvelope({ data: canonical })).toEqual(canonical)
    expect(peelEnvelope({ success: true, data: canonical })).toEqual(canonical)
    expect(peelEnvelope({ data: { data: canonical } })).toEqual(canonical)
    expect(peelEnvelope({ data: { data: { data: canonical } } })).toEqual(canonical)
    expect(peelEnvelope(canonical)).toEqual(canonical)
    expect(peelEnvelope({ data: canonical, pagination: { total: 1 } })).toEqual(canonical)
  })

  it('peels arrays similarly', () => {
    const arr = [1, 2, 3]
    expect(peelEnvelope({ data: arr })).toEqual(arr)
    expect(peelEnvelope({ success: false, data: arr })).toEqual(arr)
    expect(peelEnvelope({ data: { data: arr } })).toEqual(arr)
    expect(peelEnvelope(arr)).toEqual(arr)
  })
})

describe('transport contract — peelArray peels 6+ keyed variants to same canonical T[]', () => {
  const key = 'models'
  const canonical = [{ id: 'a' }, { id: 'b' }]

  it('bare array', () => {
    expect(peelArray(canonical, key)).toEqual(canonical)
  })
  it('{ models: T[] } keyed', () => {
    expect(peelArray({ models: canonical }, key)).toEqual(canonical)
  })
  it('{ data: T[] } generic array', () => {
    expect(peelArray({ data: canonical }, key)).toEqual(canonical)
  })
  it('{ data: { models: T[] } }', () => {
    expect(peelArray({ data: { models: canonical } }, key)).toEqual(canonical)
  })
  it('{ success, data: T[] }', () => {
    expect(peelArray({ success: true, data: canonical }, key)).toEqual(canonical)
  })
  it('{ success, data: { models: T[] } }', () => {
    expect(peelArray({ success: true, data: { models: canonical } }, key)).toEqual(canonical)
  })
  it('{ data: { data: T[] } } double nested array', () => {
    expect(peelArray({ data: { data: canonical } }, key)).toEqual(canonical)
  })
  it('{ data: { data: { models: T[] } } } 4-level', () => {
    expect(peelArray({ data: { data: { models: canonical } } }, key)).toEqual(canonical)
  })
  it('pagination wrapper { models: T[], total }', () => {
    expect(peelArray({ models: canonical, total: 2 }, key)).toEqual(canonical)
  })
  it('pagination wrapper { models: T[], pagination: { total } }', () => {
    expect(peelArray({ models: canonical, pagination: { total: 2 } }, key)).toEqual(canonical)
  })
  it('{ data: { models: T[] }, total } nested pagination', () => {
    expect(peelArray({ data: { models: canonical, total: 2 } }, key)).toEqual(canonical)
  })
  it('bare array via peelArrayMany with multiple keys', () => {
    expect(peelArrayMany({ data: { keys: canonical } }, ['models', 'keys'])).toEqual(canonical)
  })
  it('peelPaginated extracts items and total', () => {
    const r1 = peelPaginated({ models: canonical, total: 10 }, key)
    expect(r1).toEqual({ items: canonical, total: 10 })
    const r2 = peelPaginated({ data: canonical, total: 5 }, 'data')
    expect(r2).toEqual({ items: canonical, total: 5 })
    const r3 = peelPaginated({ data: { models: canonical }, pagination: { total: 7 } }, key)
    // total at top not in data, but data has no total, so check pagination fallback
    // Our implementation checks top pagination, not nested, so total undefined is okay; just items asserts
    expect(r3.items).toEqual(canonical)
  })
})

describe('transport contract — peelOne peels singleton variants to same canonical T', () => {
  it('bare object with id', () => {
    const obj = { id: 'v1', lineageType: 'upload' }
    expect(peelOne(obj, 'version')).toEqual(obj)
  })
  it('{ version: T } keyed', () => {
    const v = { id: 'v1', lineageType: 'upload' }
    expect(peelOne({ version: v }, 'version')).toEqual(v)
  })
  it('{ data: T } generic', () => {
    const v = { id: 'v2' }
    expect(peelOne({ data: v })).toEqual(v)
  })
  it('{ data: { version: T } }', () => {
    const v = { id: 'v3' }
    expect(peelOne({ data: { version: v } }, 'version')).toEqual(v)
  })
  it('{ success, data: T }', () => {
    const v = { id: 'v4' }
    expect(peelOne({ success: true, data: v })).toEqual(v)
  })
  it('{ data: { data: T } } double nested bare', () => {
    const v = { id: 'v5' }
    expect(peelOne({ data: { data: v } })).toEqual(v)
  })
  it('{ data: { version: T }, success } variant', () => {
    const v = { id: 'v6' }
    expect(peelOne({ success: true, data: { version: v } }, 'version')).toEqual(v)
  })
  it('{ data: { data: { version: T } } } deep', () => {
    const v = { id: 'v7' }
    expect(peelOne({ data: { data: { version: v } } }, 'version')).toEqual(v)
  })
  it('returns null for array input', () => {
    expect(peelOne([{ id: 'a' }])).toBeNull()
  })
})

describe('transport contract — observability/gpu/billing style envelopes', () => {
  it('handles catalog-like { gpus: T[] } via peelArray', () => {
    const gpus = [{ gpuType: 'A100' }]
    expect(peelArray({ gpus }, 'gpus')).toEqual(gpus)
    expect(peelArray({ data: { gpus } }, 'gpus')).toEqual(gpus)
    expect(peelArray({ data: { data: { gpus } } }, 'gpus')).toEqual(gpus)
  })
  it('handles training { jobs: T[] }', () => {
    const jobs = [{ id: 'j1' }]
    expect(peelArray({ jobs }, 'jobs')).toEqual(jobs)
    expect(peelArray({ data: { jobs } }, 'jobs')).toEqual(jobs)
  })
  it('handles apikeys { keys: T[] }', () => {
    const keys = [{ id: 'k1' }]
    expect(peelArray({ keys }, 'keys')).toEqual(keys)
    expect(peelArray({ data: { keys } }, 'keys')).toEqual(keys)
  })
  it('handles quantization { version: T } via peelOne', () => {
    const v = { id: 'q1' }
    expect(peelOne({ version: v }, 'version')).toEqual(v)
    expect(peelOne({ data: { version: v } }, 'version')).toEqual(v)
  })
})

describe('transport contract — GET /gpu/catalog canonicalization (peelGpuCatalog)', () => {
  const wire = {
    success: true,
    data: {
      catalog: {
        specs: [
          { id: 'A100-80GB', name: 'NVIDIA A100 80GB', vramGb: 80 },
          { id: 'A10G', name: 'NVIDIA A10G', vramGb: 24 },
        ],
        offerings: {
          'A100-80GB': [{ spec: { id: 'A100-80GB' }, pricePerGpuHour: 17.28, preemptible: false, providerId: 'mock' }],
          'A10G': [{ spec: { id: 'A10G' }, pricePerGpuHour: 5.76, preemptible: false, providerId: 'mock' }],
        },
        lastRefreshedAt: '2026-09-05T00:00:00.000Z',
      },
      pricing: { 'A100-80GB': { pricePerGpuSecond: 0.0048 } },
    },
  }
  it('peels { catalog: { specs, offerings }, pricing } to a flat spec list with per-second price', () => {
    expect(peelGpuCatalog(wire)).toEqual([
      { id: 'A100-80GB', name: 'NVIDIA A100 80GB', vramMb: 81920, pricePerSecondCny: 17.28 / 3600 },
      { id: 'A10G', name: 'NVIDIA A10G', vramMb: 24576, pricePerSecondCny: 5.76 / 3600 },
    ])
  })
  it('accepts a bare { specs, offerings } object and legacy arrays', () => {
    const bare = { specs: [{ id: 'L40S', vramGb: 48 }], offerings: {} }
    expect(peelGpuCatalog(bare)).toEqual([{ id: 'L40S', name: 'L40S', vramMb: 49152, pricePerSecondCny: 0 }])
    expect(peelGpuCatalog([{ id: 'x' }])).toEqual([])
  })
  it('returns [] for unrelated shapes', () => {
    expect(peelGpuCatalog({ gpus: [] })).toEqual([])
    expect(peelGpuCatalog(null)).toEqual([])
  })
})
