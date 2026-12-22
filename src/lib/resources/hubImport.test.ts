import { afterEach, describe, expect, it, vi } from 'vitest'
import { importFromHub, hubVariantChoices } from '@/lib/resources/hubImport'
import type { HubImportResult } from '@/types/api'
import { mockFetchJson } from '@/test/fetch-stub'

const importPayload = {
  success: true,
  data: {
    model: { id: 'mdl1', orgId: 'org1', name: 'Qwen3.8-0.6B-Instruct', defaultVersionId: null, lifecycleState: 'active', createdAt: 't', updatedAt: 't' },
    version: {
      id: 'ver1', orgId: 'org1', modelId: 'mdl1', versionNumber: 1, lifecycleState: 'available', visibility: 'private',
      manifestUri: 'm', detectionResult: null, lineageType: 'upload', source: 'hub',
      hubRef: 'Qwen/Qwen3.8-0.6B-Instruct@master', createdAt: 't', updatedAt: 't',
    },
    detection: null,
    hubRef: 'Qwen/Qwen3.8-0.6B-Instruct@master',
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
      source: 'https://modelscope.cn/models/Qwen/Qwen3.8-0.6B-Instruct',
      name: 'qwen-hub',
    })
    expect(f.mock.calls[0]![0]).toBe('/api/hub-import/models?orgId=org1')
    const init = f.mock.calls[0]![1] as RequestInit
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({ source: 'https://modelscope.cn/models/Qwen/Qwen3.8-0.6B-Instruct', name: 'qwen-hub' })
    expect(res.model.id).toBe('mdl1')
    expect(res.version.source).toBe('hub')
    expect(res.hubRef).toBe('Qwen/Qwen3.8-0.6B-Instruct@master')
    expect(res.stagedFiles).toBe(3)
    expect(res.hubFiles).toBe(7)
    expect(res.durationMs).toBe(1200)
  })

  it('importFromHub passes includePaths through when given, and omits them when empty', async () => {
    const f = mockFetchJson(importPayload)
    globalThis.fetch = f as unknown as typeof fetch
    await importFromHub('org1', { source: 'Qwen/Qwen3.8-0.6B-Instruct', includePaths: ['safetensors/model.safetensors', 'safetensors/config.json'] })
    expect(JSON.parse(String((f.mock.calls[0]![1] as RequestInit).body))).toEqual({
      source: 'Qwen/Qwen3.8-0.6B-Instruct',
      includePaths: ['safetensors/model.safetensors', 'safetensors/config.json'],
    })
    const f2 = mockFetchJson(importPayload)
    globalThis.fetch = f2 as unknown as typeof fetch
    await importFromHub('org1', { source: 'Qwen/Qwen3.8-0.6B-Instruct', includePaths: [] })
    expect(JSON.parse(String((f2.mock.calls[0]![1] as RequestInit).body))).toEqual({ source: 'Qwen/Qwen3.8-0.6B-Instruct' })
  })

  it('hubVariantChoices digs details.choices and drops malformed entries', () => {
    const valid = { id: 'gguf-q4', kind: 'gguf', label: 'GGUF Q4_K_M', fileCount: 1, totalBytes: 10, includePaths: ['gguf/model.gguf'] }
    expect(hubVariantChoices({ details: { choices: [valid, { id: 1 }, null] } })).toEqual([valid])
    expect(hubVariantChoices(new Error('boom'))).toBeNull()
    expect(hubVariantChoices({ details: { choices: [] } })).toBeNull()
    expect(hubVariantChoices({ details: { choices: [{ id: 'x', kind: 'gguf', label: 'X', includePaths: [] }] } })).toBeNull()
  })

  it('importFromHub omits optional name when unset', async () => {
    const f = mockFetchJson(importPayload)
    globalThis.fetch = f as unknown as typeof fetch
    await importFromHub('org1', { source: 'Qwen/Qwen3.8-0.6B-Instruct' })
    expect(JSON.parse(String((f.mock.calls[0]![1] as RequestInit).body))).toEqual({ source: 'Qwen/Qwen3.8-0.6B-Instruct' })
  })
})
