// models resource — createAdapterVersion wire contract (ADR-0045): the ONLY
// tenant blobs path on POST /models/:m/versions. Body must carry
// {blobs, lineageType:'fine_tune', parentVersionId} (tag optional) and the
// fetcher digs .version from the peeled payload. Plus deleteModel (gh #79):
// the soft-delete call, whose {deleted:true} body carries nothing the caller
// needs — the list refresh is what shows the result.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAdapterVersion, deleteModel } from '@/lib/resources/models'
import type { ModelVersion } from '@/types/api'
import { mockFetchError, mockFetchJson } from '@/test/fetch-stub'

const versionPayload = {
  success: true,
  data: {
    version: {
      id: 'ver2', orgId: 'org1', modelId: 'mdl1', versionNumber: 2, lifecycleState: 'available',
      visibility: 'private', manifestUri: 'm/2', lineageType: 'fine_tune',
      parentVersionId: 'ver1',
      detectionResult: { family: 'llama', parameterCount: 8, confidence: 'high' },
      createdAt: 't', updatedAt: 't',
    },
  },
}

describe('resources/models — createAdapterVersion (ADR-0045 adapter path)', () => {
  const origFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = origFetch
    vi.restoreAllMocks()
  })

  it('POSTs {blobs, lineageType: fine_tune, parentVersionId, tag} to /models/:m/versions?orgId=… and digs .version', async () => {
    const f = mockFetchJson(versionPayload)
    globalThis.fetch = f as unknown as typeof fetch
    const blobs = [{ sha256: 'a'.repeat(64), size: 4096, originalPath: 'adapter.safetensors' }]
    const res: ModelVersion = await createAdapterVersion('org1', 'mdl1', {
      blobs,
      parentVersionId: 'ver1',
      tag: 'lora-r8',
    })
    expect(f.mock.calls[0]![0]).toBe('/api/models/mdl1/versions?orgId=org1')
    const init = f.mock.calls[0]![1] as RequestInit
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({
      blobs,
      lineageType: 'fine_tune',
      parentVersionId: 'ver1',
      tag: 'lora-r8',
    })
    expect(res.id).toBe('ver2')
    expect(res.lineageType).toBe('fine_tune')
    expect(res.parentVersionId).toBe('ver1')
  })

  it('omits the optional tag', async () => {
    const f = mockFetchJson(versionPayload)
    globalThis.fetch = f as unknown as typeof fetch
    await createAdapterVersion('org1', 'mdl1', {
      blobs: [{ sha256: 'a'.repeat(64), size: 1, originalPath: 'a.safetensors' }],
      parentVersionId: 'ver1',
    })
    expect(JSON.parse(String((f.mock.calls[0]![1] as RequestInit).body)).tag).toBeUndefined()
  })

  it('DELETEs /models/:m?orgId=… (gh #79) and reads nothing off the answer', async () => {
    const f = mockFetchJson({ success: true, data: { deleted: true } })
    globalThis.fetch = f as unknown as typeof fetch
    await expect(deleteModel('org1', 'mdl1')).resolves.toBeUndefined()
    expect(f.mock.calls[0]![0]).toBe('/api/models/mdl1?orgId=org1')
    expect((f.mock.calls[0]![1] as RequestInit).method).toBe('DELETE')
  })

  it('surfaces a refused delete instead of resolving quietly', async () => {
    const f = mockFetchError({ success: false, error: { code: 'model-registry.MODEL_NOT_FOUND', message: 'Model not found' } }, 404)
    globalThis.fetch = f as unknown as typeof fetch
    await expect(deleteModel('org1', 'mdl-gone')).rejects.toThrow()
  })
})
