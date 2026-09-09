// Hub-import resource fetchers — URL/method/body wire contract + the resource-owned
// peel (apiFetch peel:false → transport peelEnvelope) over the multi-part payloads
// the generic singleton peeler would collapse.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { importFromHub, pinVersion } from '@/lib/resources/hubImport'
import type { HubImportResult, HubPinResult } from '@/types/api'

function mockFetchJson(json: unknown) {
  return vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    headers: { get: (name: string) => (name.toLowerCase() === 'content-type' ? 'application/json' : null) },
    json: async () => json,
  } as unknown as Response)
}

const importPayload = {
  success: true,
  data: {
    model: { id: 'mdl1', orgId: 'org1', name: 'Qwen2.5-0.5B-Instruct', defaultVersionId: null, lifecycleState: 'active', createdAt: 't', updatedAt: 't' },
    version: {
      id: 'ver1', orgId: 'org1', modelId: 'mdl1', versionNumber: 1, lifecycleState: 'available', visibility: 'private',
      manifestUri: 'm', detectionResult: null, lineageType: 'upload', source: 'hub',
      hubRef: 'Qwen/Qwen2.5-0.5B-Instruct@master', stagedAt: null, createdAt: 't', updatedAt: 't',
    },
    detection: null,
    hubRef: 'Qwen/Qwen2.5-0.5B-Instruct@master',
    stagedFiles: 3,
    hubFiles: 7,
    stagedBytes: 1024,
    hubBytes: 2048,
    durationMs: 1200,
  },
}

describe('resources/hubImport — wire paths + resource-owned peel', () => {
  const origFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = origFetch
    vi.restoreAllMocks()
  })

  it('importFromHub POSTs {source,name} to /hub-import/models?orgId=… and keeps the multi-part payload', async () => {
    const f = mockFetchJson(importPayload)
    globalThis.fetch = f as unknown as typeof fetch
    const res: HubImportResult = await importFromHub('org1', {
      source: 'https://modelscope.cn/models/Qwen/Qwen2.5-0.5B-Instruct',
      name: 'qwen-hub',
    })
    expect(f.mock.calls[0]![0]).toBe('/hub-import/models?orgId=org1')
    const init = f.mock.calls[0]![1] as RequestInit
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({ source: 'https://modelscope.cn/models/Qwen/Qwen2.5-0.5B-Instruct', name: 'qwen-hub' })
    // The generic peeler would collapse {model, version, …} to the model singleton —
    // the fetcher's peelEnvelope keeps every part the import card renders.
    expect(res.model.id).toBe('mdl1')
    expect(res.version.source).toBe('hub')
    expect(res.hubRef).toBe('Qwen/Qwen2.5-0.5B-Instruct@master')
    expect(res.stagedFiles).toBe(3)
    expect(res.hubFiles).toBe(7)
    expect(res.durationMs).toBe(1200)
  })

  it('importFromHub omits optional name when unset', async () => {
    const f = mockFetchJson(importPayload)
    globalThis.fetch = f as unknown as typeof fetch
    await importFromHub('org1', { source: 'Qwen/Qwen2.5-0.5B-Instruct' })
    expect(JSON.parse(String((f.mock.calls[0]![1] as RequestInit).body))).toEqual({ source: 'Qwen/Qwen2.5-0.5B-Instruct' })
  })

  it('pinVersion POSTs /hub-import/versions/:versionId/pin?orgId=… and returns the pin shape', async () => {
    const payload = {
      success: true,
      data: { alreadyPinned: false, newlyStaged: { files: 2, bytes: 988_000_000 }, version: { id: 'ver1', stagedAt: 'now' }, durationMs: 5 },
    }
    const f = mockFetchJson(payload)
    globalThis.fetch = f as unknown as typeof fetch
    const res: HubPinResult = await pinVersion('org1', 'ver1')
    expect(f.mock.calls[0]![0]).toBe('/hub-import/versions/ver1/pin?orgId=org1')
    expect((f.mock.calls[0]![1] as RequestInit).method).toBe('POST')
    expect(res.alreadyPinned).toBe(false)
    expect(res.newlyStaged.files).toBe(2)
    expect(res.newlyStaged.bytes).toBe(988_000_000)
    expect(res.version.stagedAt).toBe('now')
  })
})
