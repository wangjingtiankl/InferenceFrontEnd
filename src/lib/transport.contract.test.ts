// Contract tests — transport adapter peels every envelope variant to canonical shape.
// Mocks fetch for apiFetch generic peeling (the exact path production takes) and asserts
// peelToCanonical / peelEnvelope / resource-module GPU canonicalization directly.
// No page mounting — pure transport function tests.

import { describe, it, expect, vi, afterEach } from 'vitest'
import { apiFetch, ApiError, GatewayApiError } from '@/lib/api'
import { peelEnvelope, peelToCanonical } from '@/lib/transport'
import { peelGpuCatalog } from '@/lib/resources/gpu'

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

describe('transport contract — apiFetch peels generic envelope via peelToCanonical', () => {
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

  it('peel:false returns the raw JSON envelope (resource-owned multi-part shapes, e.g. hub-import)', async () => {
    const payload = { success: true, data: { model: { id: 'm1' }, version: { id: 'v1' } } }
    globalThis.fetch = mockFetchJson(payload) as unknown as typeof fetch
    const res = await apiFetch<typeof payload>('/test', { peel: false })
    expect(res).toEqual(payload)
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

describe('transport contract — peelToCanonical peels keyed collection variants to the same T[]', () => {
  const key = 'models'
  const canonical = [{ id: 'a' }, { id: 'b' }]

  it('bare array', () => {
    expect(peelToCanonical(canonical)).toEqual(canonical)
  })
  it('{ models: T[] } keyed', () => {
    expect(peelToCanonical({ models: canonical })).toEqual(canonical)
  })
  it('{ data: T[] } generic array', () => {
    expect(peelToCanonical({ data: canonical })).toEqual(canonical)
  })
  it('{ data: { models: T[] } }', () => {
    expect(peelToCanonical({ data: { models: canonical } })).toEqual(canonical)
  })
  it('{ success, data: T[] }', () => {
    expect(peelToCanonical({ success: true, data: canonical })).toEqual(canonical)
  })
  it('{ success, data: { models: T[] } }', () => {
    expect(peelToCanonical({ success: true, data: { models: canonical } })).toEqual(canonical)
  })
  it('{ data: { data: T[] } } double nested array', () => {
    expect(peelToCanonical({ data: { data: canonical } })).toEqual(canonical)
  })
  it('{ data: { data: { models: T[] } } } 4-level', () => {
    expect(peelToCanonical({ data: { data: { models: canonical } } })).toEqual(canonical)
  })
  it('pagination wrapper { models: T[], total }', () => {
    expect(peelToCanonical({ models: canonical, total: 2 })).toEqual(canonical)
  })
  it('pagination wrapper { models: T[], pagination: { total } }', () => {
    expect(peelToCanonical({ models: canonical, pagination: { total: 2 } })).toEqual(canonical)
  })
  it('{ data: { models: T[] }, total } nested pagination', () => {
    expect(peelToCanonical({ data: { models: canonical, total: 2 } })).toEqual(canonical)
  })
  it('lone array property without a known key strips to the array (quantization options)', () => {
    const options = [{ method: 'awq', bits: 4 }]
    expect(peelToCanonical({ data: { options } })).toEqual(options)
    expect(peelToCanonical({ options })).toEqual(options)
  })
  it('unknown lone array + non-meta sibling stays wrapped', () => {
    const arr = [{ id: 'a' }]
    expect(peelToCanonical({ widgets: arr, other: true })).toEqual({ widgets: arr, other: true })
  })
  it(`handles ${key}/jobs/keys/records/usage collection keys`, () => {
    const arr = [{ id: 'k1' }]
    expect(peelToCanonical({ jobs: arr })).toEqual(arr)
    expect(peelToCanonical({ keys: arr })).toEqual(arr)
    expect(peelToCanonical({ data: { records: arr } })).toEqual(arr)
    expect(peelToCanonical({ data: { usage: arr } })).toEqual(arr)
  })
})

describe('transport contract — peelToCanonical singleton keys', () => {
  it('bare object with id passes through', () => {
    const obj = { id: 'v1', lineageType: 'upload' }
    expect(peelToCanonical(obj)).toEqual(obj)
  })
  it('{ version: T } keyed', () => {
    const v = { id: 'v1', lineageType: 'upload' }
    expect(peelToCanonical({ version: v })).toEqual(v)
    expect(peelToCanonical({ data: { version: v } })).toEqual(v)
  })
  it('{ deployment: T } keyed (detail pages)', () => {
    const d = { id: 'dep1', name: 'n', state: 'ready' }
    expect(peelToCanonical({ deployment: d })).toEqual(d)
    expect(peelToCanonical({ success: true, data: { deployment: d } })).toEqual(d)
  })
  it('{ job: T, progress, status } → job (progress/status siblings dropped)', () => {
    const job = { id: 'job1', state: 'running' }
    expect(peelToCanonical({ job, progress: { percent: 5 }, status: { state: 'running' } })).toEqual(job)
  })
  it("{ key: 'sk-…' } string value is NOT peeled (created api-key flat shape survives)", () => {
    const flat = { key: 'sk-abc', keyId: 'id1', keyPrefix: 'sk-abc', id: 'id1', name: 'k', prefix: 'sk-abc', scopes: [], createdAt: 't' }
    expect(peelToCanonical(flat)).toEqual(flat)
  })
  it('id-less singleton guard exceptions: plan / result / estimate / catalog', () => {
    const plan = { gpuType: 'A100-80G', gpuCount: 1, vramBreakdown: { totalRequiredMb: 20000 } }
    expect(peelToCanonical({ plan })).toEqual(plan)
    expect(peelToCanonical({ success: true, data: { plan } })).toEqual(plan)
    const result = { valid: true, plan: { gpuType: 'L20-48G' } }
    expect(peelToCanonical({ result })).toEqual(result)
    const estimate = { estimatedTps: 3000, ttftTier: 'standard' }
    expect(peelToCanonical({ estimate })).toEqual(estimate)
    const catalog = { specs: [{ id: 'A100-80G' }], offerings: {}, lastRefreshedAt: '2026-09-07T00:00:00Z' }
    expect(peelToCanonical({ catalog, pricing: {} })).toEqual(catalog)
  })
  it('multi-key payloads without a matching singleton stay intact (eval {run, report})', () => {
    const payload = { run: { id: 'r1', state: 'completed' }, report: { candidate: { examples: [] } } }
    expect(peelToCanonical(payload)).toEqual(payload)
  })
  it('multi-part {model, version, …} collapses to the model singleton — hub-import resources opt out via apiFetch peel:false', () => {
    const payload = { model: { id: 'm1' }, version: { id: 'v1' }, hubRef: 'ns/name@main' }
    expect(peelToCanonical(payload)).toEqual({ id: 'm1' })
  })
  it('lone keyed object without id and without exception stays wrapped', () => {
    const capacity = { gpuType: 'A100-80G', availableCount: 3 }
    expect(peelToCanonical({ capacity })).toEqual({ capacity })
  })
})

describe('transport contract — GET /gpu/catalog canonicalization (resources/gpu)', () => {
  const wire = {
    success: true,
    data: {
      catalog: {
        specs: [
          { id: 'A100-80GB', name: 'NVIDIA A100 80GB', vramGb: 80 },
          { id: 'A10G', name: 'NVIDIA A10G', vramGb: 24 },
        ],
        offerings: {
          // Tenant-wire offering: {spec, preemptible} only — no providerId,
          // no pricePerGpuHour (issue 11 upstream confidentiality).
          'A100-80GB': [{ spec: { id: 'A100-80GB' }, preemptible: false }],
          'A10G': [{ spec: { id: 'A10G' }, preemptible: false }],
        },
        lastRefreshedAt: '2026-09-05T00:00:00.000Z',
      },
      pricing: { 'A100-80GB': { pricePerGpuSecond: 0.0048 } },
    },
  }
  it('peels { catalog: { specs, offerings }, pricing } to a flat spec list', () => {
    expect(peelGpuCatalog(wire)).toEqual([
      { id: 'A100-80GB', name: 'NVIDIA A100 80GB', vramMb: 81920 },
      { id: 'A10G', name: 'NVIDIA A10G', vramMb: 24576 },
    ])
  })
  it('peels through the canonical peeler first (catalog singleton exception)', () => {
    // {success,data:{catalog,…}} → the inner catalog object (pricing sibling dropped —
    // nothing consumes it; sizing bodies need specs+offerings+lastRefreshedAt).
    const inner = peelToCanonical<Record<string, unknown>>(wire)
    expect(inner).toEqual(wire.data.catalog)
    expect(peelGpuCatalog(inner)).toEqual([
      { id: 'A100-80GB', name: 'NVIDIA A100 80GB', vramMb: 81920 },
      { id: 'A10G', name: 'NVIDIA A10G', vramMb: 24576 },
    ])
  })
  it('accepts a bare { specs, offerings } object and legacy arrays', () => {
    const bare = { specs: [{ id: 'L40S', vramGb: 48 }], offerings: {} }
    expect(peelGpuCatalog(bare)).toEqual([{ id: 'L40S', name: 'L40S', vramMb: 49152 }])
    expect(peelGpuCatalog([{ id: 'x' }])).toEqual([])
  })
  it('returns [] for unrelated shapes', () => {
    expect(peelGpuCatalog({ gpus: [] })).toEqual([])
    expect(peelGpuCatalog(null)).toEqual([])
  })
})

describe('transport contract — parseError envelope discrimination', () => {
  const origFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = origFetch
    vi.restoreAllMocks()
  })

  function mockFetchError(json: unknown, status: number, headers: Record<string, string> = {}, contentType = 'application/json') {
    return vi.fn().mockResolvedValue({
      ok: false,
      status,
      statusText: `status-${status}`,
      headers: {
        get: (name: string) => {
          const n = name.toLowerCase()
          if (n === 'content-type') return contentType
          return headers[n] ?? null
        },
      },
      json: async () => json,
      // parseError reaches text() only on the non-JSON / no-envelope fallthrough;
      // a plain marker is enough (serializing here would trip check:tokens).
      text: async () => (typeof json === 'string' ? json : 'error body'),
    } as unknown as Response)
  }

  it('SaasKit {success:false, error:{code,message,details}} → ApiError, not GatewayApiError', async () => {
    const body = {
      success: false,
      error: { code: 'quantization.VERSION_NOT_STAGED', message: 'pin the version first', details: { versionId: 'v1' } },
    }
    globalThis.fetch = mockFetchError(body, 409) as unknown as typeof fetch
    const err = await apiFetch('/test').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).not.toBeInstanceOf(GatewayApiError)
    const e = err as ApiError
    expect(e.code).toBe('quantization.VERSION_NOT_STAGED')
    expect(e.message).toBe('pin the version first')
    expect(e.status).toBe(409)
    expect(e.details).toEqual({ versionId: 'v1' })
  })

  it('SaasKit envelope keeps Retry-After header on ApiError (429 auth.OTP_RATE_LIMITED)', async () => {
    const body = { success: false, error: { code: 'auth.OTP_RATE_LIMITED', message: 'too many' } }
    globalThis.fetch = mockFetchError(body, 429, { 'retry-after': '7' }) as unknown as typeof fetch
    const err = (await apiFetch('/test').catch((e: unknown) => e)) as ApiError
    expect(err).toBeInstanceOf(ApiError)
    expect(err.retryAfter).toBe(7)
  })

  it('gateway {error:{type,code,param,retry_after}} → GatewayApiError (type is the discriminator)', async () => {
    const body = {
      error: {
        type: 'rate_limit_error',
        message: 'token bucket empty',
        code: 'api-gateway.TOKEN_RATE_LIMITED',
        param: null,
        retry_after: 12,
      },
    }
    globalThis.fetch = mockFetchError(body, 429, { 'retry-after': '12' }) as unknown as typeof fetch
    const err = (await apiFetch('/test').catch((e: unknown) => e)) as GatewayApiError
    expect(err).toBeInstanceOf(GatewayApiError)
    expect(err).not.toBeInstanceOf(ApiError)
    expect(err.type).toBe('rate_limit_error')
    expect(err.code).toBe('api-gateway.TOKEN_RATE_LIMITED')
    expect(err.retryAfter).toBe(12)
  })

  it('flat {code,message,status} → ApiError', async () => {
    const body = { code: 'model-registry.MODEL_NOT_FOUND', message: 'Model x not found', status: 404 }
    globalThis.fetch = mockFetchError(body, 404) as unknown as typeof fetch
    const err = (await apiFetch('/test').catch((e: unknown) => e)) as ApiError
    expect(err).toBeInstanceOf(ApiError)
    expect(err.code).toBe('model-registry.MODEL_NOT_FOUND')
    expect(err.status).toBe(404)
  })

  it('nested error without code or type → generic http.NNN ApiError', async () => {
    globalThis.fetch = mockFetchError({ success: false, error: { message: 'no code here' } }, 500) as unknown as typeof fetch
    const err = (await apiFetch('/test').catch((e: unknown) => e)) as ApiError
    expect(err).toBeInstanceOf(ApiError)
    expect(err.code).toBe('http.500')
  })

  it('non-JSON error body → http.NNN ApiError with text', async () => {
    globalThis.fetch = mockFetchError('boom', 502, {}, 'text/plain') as unknown as typeof fetch
    const err = (await apiFetch('/test').catch((e: unknown) => e)) as ApiError
    expect(err).toBeInstanceOf(ApiError)
    expect(err.code).toBe('http.502')
    expect(err.message).toBe('boom')
  })
})
