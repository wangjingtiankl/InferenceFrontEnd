// Contract tests — transport adapter peels the standard {success,data}/{data}
// envelope ONLY; keyed wrappers and multi-part payloads survive intact so each
// resource fetcher digs its own documented keys (a new backend sibling can no
// longer change a return type or be silently dropped).
// The peel stops AT the envelope boundary: a `{success,data}` layer is the last
// layer peeled, so everything below it is domain payload — a domain field
// named `data` (Notification.data, the notice's `actionUrl` carrier) survives
// with its siblings. The legacy bare `{data:…}` form (no `success`) keeps
// peeling exactly as before.
// Mocks fetch for apiFetch (the exact path production takes) and asserts
// peelEnvelope / resource-module GPU canonicalization directly.
// No page mounting — pure transport function tests.

import { describe, it, expect, vi, afterEach } from 'vitest'
import { apiFetch, gatewayFetch, ApiError, GatewayApiError } from '@/lib/api'
import { peelEnvelope } from '@/lib/transport'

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

describe('transport contract — apiFetch peels the standard envelope only', () => {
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

  it('peels pagination wrapper { data: T[], total } to T[] (envelope-level meta ignored)', async () => {
    const arr = [{ id: 'p1' }]
    globalThis.fetch = mockFetchJson({ data: arr, total: 10 }) as unknown as typeof fetch
    const res = await apiFetch<typeof arr>('/test')
    expect(res).toEqual(arr)
  })

  it('keyed collection { data: { models: T[] } } survives for the resource layer to dig', async () => {
    const payload = { success: true, data: { models: [{ id: 'a' }], total: 1 } }
    globalThis.fetch = mockFetchJson(payload) as unknown as typeof fetch
    const res = await apiFetch<typeof payload.data>('/test')
    expect(res).toEqual(payload.data)
  })

  it('keyed singleton { data: { deployment: T } } survives whole', async () => {
    const payload = { success: true, data: { deployment: { id: 'dep1', name: 'n', state: 'ready' } } }
    globalThis.fetch = mockFetchJson(payload) as unknown as typeof fetch
    const res = await apiFetch<typeof payload.data>('/test')
    expect(res).toEqual(payload.data)
  })

  it('multi-part { job, progress, status } keeps every sibling — no silent drop (C1 regression pin)', async () => {
    const payload = {
      success: true,
      data: { job: { id: 'job1', state: 'running' }, progress: { percent: 5 }, status: { state: 'running', elapsedSeconds: 12 } },
    }
    globalThis.fetch = mockFetchJson(payload) as unknown as typeof fetch
    const res = await apiFetch<typeof payload.data>('/test')
    expect(res).toEqual(payload.data)
  })

  it('a new backend sibling on a keyed payload stays additive — shape unchanged', async () => {
    const payload = { success: true, data: { model: { id: 'm1' }, versions: [{ id: 'v1' }] } }
    globalThis.fetch = mockFetchJson(payload) as unknown as typeof fetch
    const res = await apiFetch<typeof payload.data>('/test')
    expect(res).toEqual(payload.data)
  })

  it('a domain field named `data` survives the envelope — the notification read keeps its id/title', async () => {
    // The notification read answers {success, data:{id,title,data:{actionUrl}}}:
    // `data` here is Notification.data (the notice's action carrier), NOT an
    // envelope layer — peeling past {success,data} would drop id/title.
    const payload = { success: true, data: { id: 'n1', title: 't', data: { actionUrl: '/billing' } } }
    globalThis.fetch = mockFetchJson(payload) as unknown as typeof fetch
    const res = await apiFetch<{ id: string; title: string; data: { actionUrl: string } }>('/notifications/inbox/n1/read')
    expect(res).toEqual({ id: 'n1', title: 't', data: { actionUrl: '/billing' } })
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

  it('a domain field named `data` survives the envelope', () => {
    // {success,data} is the last layer peeled — below it everything is domain
    // payload, so a domain field named `data` keeps its value AND its siblings.
    const peeled = peelEnvelope<{ id: string; title: string; data: { actionUrl: string } }>({
      success: true,
      data: { id: 'n1', title: 't', data: { actionUrl: '/billing' } },
    })
    expect(peeled.id).toBe('n1')
    expect(peeled.title).toBe('t')
    expect(peeled.data.actionUrl).toBe('/billing')
  })

  it('a domain field named `data` survives a deeper bare-{data} wrapper too', () => {
    // The legacy bare form still peels its wrapper layers, then stops at the
    // {success,data} envelope — the domain `data` below it is never peeled.
    const peeled = peelEnvelope<{ id: string; data: { actionUrl: string } }>({
      data: { success: true, data: { id: 'n2', data: { actionUrl: '/contracts' } } },
    })
    expect(peeled).toEqual({ id: 'n2', data: { actionUrl: '/contracts' } })
  })

  it('a null payload does NOT peel: the walk stops and returns the ENVELOPE object (current wire contract)', () => {
    // `data: null` breaks the walk — apiFetch hands back the envelope itself,
    // never `null`. No mounted handler answers ok(null) today; if one ever
    // does, this pin forces the decision here first (returning null would
    // also need a guard in mock/testkit dig, which reads peelEnvelope(body)[key]).
    const envelope = { success: true, data: null }
    expect(peelEnvelope(envelope)).toBe(envelope)
    const legacy = { data: null }
    expect(peelEnvelope(legacy)).toBe(legacy)
  })
})

describe('transport contract — parseError envelope discrimination', () => {
  const origFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = origFetch
    vi.restoreAllMocks()
  })

  function mockFetchError(json: unknown, status: number, headers: Record<string, string> = {}, contentType = 'application/json') {
    // `body:` holds the serialized wire form — text() replays it (same idiom as
    // report.test.ts's mockErrorFetch). parseErrorInner reads the body once via
    // text() and probes JSON from that text, so text()/json() must agree like a
    // real single-use Response body.
    const wire = { body: typeof json === 'string' ? json : JSON.stringify(json) }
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
      text: async () => wire.body,
    } as unknown as Response)
  }

  it('SaasKit {success:false, error:{code,message,details}} → ApiError, not GatewayApiError', async () => {
    const body = {
      success: false,
      error: { code: 'training-lifecycle.UPSTREAM_MODEL_UNREACHABLE', message: 'the hub link is dead', details: { versionId: 'v1' } },
    }
    globalThis.fetch = mockFetchError(body, 422) as unknown as typeof fetch
    const err = await apiFetch('/test').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).not.toBeInstanceOf(GatewayApiError)
    const e = err as ApiError
    expect(e.code).toBe('training-lifecycle.UPSTREAM_MODEL_UNREACHABLE')
    expect(e.message).toBe('the hub link is dead')
    expect(e.status).toBe(422)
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

  it('absolute and protocol-relative paths are refused before any fetch (REACT-NET-001)', async () => {
    const fetchSpy = vi.fn()
    globalThis.fetch = fetchSpy as unknown as typeof fetch
    await expect(apiFetch('https://evil.example/models')).rejects.toThrow(/relative resource paths only/)
    await expect(apiFetch('//evil.example/models')).rejects.toThrow(/relative resource paths only/)
    await expect(gatewayFetch('//evil.example/v1/chat/completions', 'sk-x', {})).rejects.toThrow(/relative resource paths only/)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('a caller-supplied /api prefix is refused before any fetch — the join owns the namespace', async () => {
    // apiFetch('/api/models') would hit the wire as /api/api/models — a silent
    // 404 today, so buildUrl refuses it loudly instead. The gateway path and a
    // bare '/api' throw too.
    const fetchSpy = vi.fn()
    globalThis.fetch = fetchSpy as unknown as typeof fetch
    await expect(apiFetch('/api/models')).rejects.toThrow(/already carries the \/api namespace/)
    await expect(apiFetch('/api')).rejects.toThrow(/already carries the \/api namespace/)
    await expect(gatewayFetch('/api/v1/chat/completions', 'sk-x', {})).rejects.toThrow(/already carries the \/api namespace/)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('/api-keys (the legitimate near-miss) and the root probes pass the guard untouched', async () => {
    // The guard is boundary-exact `(\/|$)`, never `\b`: the `-` in /api-keys is
    // a word boundary too, so a \b guard would break the api-keys resource.
    globalThis.fetch = mockFetchJson({ ok: true }) as unknown as typeof fetch
    await expect(apiFetch('/api-keys/key-1')).resolves.toEqual({ ok: true })
    await expect(apiFetch('/health')).resolves.toEqual({ ok: true })
    await expect(apiFetch('/ready')).resolves.toEqual({ ok: true })
  })
})
