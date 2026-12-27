import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { hashBlobSha256 } from './hash'
import { MAX_UPLOAD_BYTES, MULTIPART_THRESHOLD, UPLOAD_PART_SIZE } from './constants'
import { uploadBlob } from './upload'
import { FakeXHR, stubFetch, stubResponse } from '@/test/fetch-stub'

describe('uploadBlob', () => {
  const UPLOAD_ID = '11111111-2222-4333-8444-555555555555'
  const origFetch = globalThis.fetch
  const origXHR = globalThis.XMLHttpRequest

  beforeEach(() => {
    FakeXHR.instances = []
    FakeXHR.handler = () => {}
    globalThis.XMLHttpRequest = FakeXHR as unknown as typeof XMLHttpRequest
    localStorage.clear()
  })
  afterEach(() => {
    globalThis.fetch = origFetch
    globalThis.XMLHttpRequest = origXHR
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('rejects FILE_TOO_LARGE before any network', async () => {
    const f = stubFetch([])
    const file = new File([], 'huge.bin')
    Object.defineProperty(file, 'size', { value: MAX_UPLOAD_BYTES + 1 })
    await expect(uploadBlob(file, 'org1')).rejects.toMatchObject({ code: 'FILE_TOO_LARGE' })
    expect(f).not.toHaveBeenCalled()
    expect(FakeXHR.instances).toHaveLength(0)
  })

  it('single-PUT: retries a 5xx, then completes and returns {sha256, blobKey}', async () => {
    const file = new File([new Uint8Array([1, 2, 3, 4, 5])], 'w.bin')
    const sha = await hashBlobSha256(file)
    const completeBodies: Array<Record<string, unknown> | null> = []
    stubFetch([
      ['/init-upload', () => stubResponse({ uploadUrl: 'https://s3.test/put', uploadId: UPLOAD_ID, blobKey: `uploads/org1/${sha}/${UPLOAD_ID}` }, { status: 200 })],
      ['/complete', (body) => { completeBodies.push(body); return stubResponse({ blob: { sha256: sha, size: file.size, originalPath: file.name } }, { status: 200 }) }],
    ])
    let attempts = 0
    FakeXHR.handler = (xhr) => {
      attempts++
      xhr.emitProgress(file.size, file.size)
      xhr.respond(attempts === 1 ? 500 : 200, '"etag"')
    }
    const progress: { phase: string; pct: number }[] = []
    const res = await uploadBlob(file, 'org1', { onProgress: (p) => progress.push(p) })
    expect(res).toEqual({ sha256: sha, blobKey: `blobs/${sha}` })
    expect(completeBodies).toHaveLength(1)
    expect(completeBodies[0]).toMatchObject({ sha256: sha, size: file.size, originalPath: file.name, uploadId: UPLOAD_ID })
    expect(FakeXHR.instances).toHaveLength(2)
    expect(progress.some((p) => p.phase === 'hashing')).toBe(true)
    expect(progress.some((p) => p.phase === 'uploading' && p.pct === 100)).toBe(true)
  })

  it('single-PUT: a 4xx is never retried', async () => {
    const file = new File([new Uint8Array([9])], 'w.bin')
    const sha = await hashBlobSha256(file)
    stubFetch([['/init-upload', () => stubResponse({ uploadUrl: 'https://s3.test/put', uploadId: UPLOAD_ID, blobKey: `uploads/org1/${sha}/${UPLOAD_ID}` }, { status: 200 })]])
    FakeXHR.handler = (xhr) => xhr.respond(403)
    await expect(uploadBlob(file, 'org1')).rejects.toMatchObject({ code: 'UPLOAD_FAILED', status: 403 })
    expect(FakeXHR.instances).toHaveLength(1)
  })

  it('single-PUT: echoes the init response requiredHeaders verbatim on the PUT', async () => {
    const file = new File([new Uint8Array([1])], 'w.bin')
    const sha = await hashBlobSha256(file)
    stubFetch([
      ['/init-upload', () => stubResponse({ uploadUrl: 'https://s3.test/put', uploadId: UPLOAD_ID, requiredHeaders: { 'x-oss-forbid-overwrite': 'true' }, blobKey: `uploads/org1/${sha}/${UPLOAD_ID}` }, { status: 200 })],
      ['/complete', () => stubResponse({ blob: { sha256: sha, size: file.size, originalPath: file.name } }, { status: 200 })],
    ])
    FakeXHR.handler = (xhr) => xhr.respond(200, '"etag"')
    await uploadBlob(file, 'org1')
    expect(FakeXHR.instances[0]!.requestHeaders.get('x-oss-forbid-overwrite')).toBe('true')
  })

  it('single-PUT: a deny-tripped PUT re-inits — exists:true returns canonical without complete', async () => {
    const file = new File([new Uint8Array([7])], 'w.bin')
    const sha = await hashBlobSha256(file)
    let inits = 0
    const f = stubFetch([
      [
        '/init-upload',
        () => {
          inits++
          return stubResponse(inits === 1 ? { uploadUrl: 'https://s3.test/put', uploadId: UPLOAD_ID, requiredHeaders: {}, blobKey: `uploads/org1/${sha}/${UPLOAD_ID}`, exists: false } : { uploadUrl: null, uploadId: null, requiredHeaders: {}, blobKey: `blobs/${sha}`, exists: true }, { status: 200 })
        },
      ],
      ['/complete', () => stubResponse({ blob: { sha256: sha, size: file.size, originalPath: file.name } }, { status: 200 })],
    ])
    FakeXHR.handler = (xhr) => xhr.respond(409)
    const res = await uploadBlob(file, 'org1')
    expect(res).toEqual({ sha256: sha, blobKey: `blobs/${sha}` })
    expect(inits).toBe(2)
    expect(f.mock.calls.filter((c) => String(c[0]).includes('/complete'))).toHaveLength(0)
  })

  it('abort during the PUT aborts the XHR and rejects AbortError', async () => {
    const file = new File([new Uint8Array([9])], 'w.bin')
    const sha = await hashBlobSha256(file)
    const f = stubFetch([['/init-upload', () => stubResponse({ uploadUrl: 'https://s3.test/put', uploadId: UPLOAD_ID, blobKey: `uploads/org1/${sha}/${UPLOAD_ID}` }, { status: 200 })]])
    const ac = new AbortController()
    FakeXHR.handler = () => ac.abort()
    await expect(uploadBlob(file, 'org1', { signal: ac.signal })).rejects.toMatchObject({ name: 'AbortError' })
    expect(f.mock.calls.every((c) => !String(c[0]).includes('/complete'))).toBe(true)
  })

  it('multipart: init → batched sign-parts → part PUTs → complete; resume entry cleared', async () => {
    const file = new File([new Uint8Array(MULTIPART_THRESHOLD)], 'big.bin')
    const sha = await hashBlobSha256(file)
    const uploadId = 'mock-abc123'
    const key = `uploads/org1/${sha}/${UPLOAD_ID}`
    const calls: { url: string; body: Record<string, unknown> | null }[] = []
    const f = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null
      calls.push({ url, body })
      if (url.includes('/multipart/init')) return stubResponse({ uploadId, key, partSize: UPLOAD_PART_SIZE, exists: false }, { status: 200 })
      if (url.includes('/multipart/sign-parts')) {
        const partNumbers = (body?.partNumbers ?? []) as number[]
        return stubResponse({ urls: partNumbers.map((n) => ({ partNumber: n, url: `https://s3.test/part/${n}` })) }, { status: 200 })
      }
      if (url.includes('/multipart/complete')) return stubResponse({ blob: { sha256: sha, size: file.size, originalPath: file.name } }, { status: 200 })
      return stubResponse({ code: 'test.NOT_FOUND', message: `no stub for ${url}` }, { status: 404 })
    })
    globalThis.fetch = f as unknown as typeof fetch
    FakeXHR.handler = (xhr) => {
      xhr.emitProgress(1, 1)
      xhr.respond(200, `"etag-${xhr.url.split('/').pop()}"`)
    }
    const progress: { phase: string; pct: number }[] = []
    const res = await uploadBlob(file, 'org1', { onProgress: (p) => progress.push(p) })

    expect(res).toEqual({ sha256: sha, blobKey: `blobs/${sha}` })
    const sign = calls.find((c) => c.url.includes('/multipart/sign-parts'))
    expect(sign?.body).toMatchObject({ uploadId, key })
    const totalParts = Math.ceil(file.size / UPLOAD_PART_SIZE)
    expect(FakeXHR.instances).toHaveLength(totalParts)
    expect(calls.some((c) => c.url.includes('/multipart/list-parts'))).toBe(false)
    const complete = calls.find((c) => c.url.includes('/multipart/complete'))
    expect(complete?.body).toMatchObject({ uploadId, key, sha256: sha, size: file.size, originalPath: 'big.bin' })
    expect(complete?.body?.parts).toEqual([
      { partNumber: 1, etag: '"etag-1"' },
      { partNumber: 2, etag: '"etag-2"' },
    ])
    expect(localStorage.getItem(`togence:mpu:${sha}`)).toBeNull()
    expect(progress.filter((p) => p.phase === 'uploading').length).toBeGreaterThan(0)
  })

  it('single-PUT: init exists:true skips PUT and complete, returns canonical', async () => {
    const file = new File([new Uint8Array([3, 1, 4])], 'w.bin')
    const sha = await hashBlobSha256(file)
    const f = stubFetch([
      ['/init-upload', () => stubResponse({ uploadUrl: null, uploadId: null, requiredHeaders: {}, blobKey: `blobs/${sha}`, exists: true }, { status: 200 })],
      ['/complete', () => stubResponse({ blob: { sha256: sha, size: file.size, originalPath: file.name } }, { status: 200 })],
    ])
    FakeXHR.handler = (xhr) => xhr.respond(200, '"etag"')
    const res = await uploadBlob(file, 'org1')
    expect(res).toEqual({ sha256: sha, blobKey: `blobs/${sha}` })
    expect(FakeXHR.instances).toHaveLength(0)
    expect(f.mock.calls.filter((c) => String(c[0]).includes('/complete'))).toHaveLength(0)
  })

  it('single-PUT: transient complete failure retries with the same uploadId', async () => {
    const file = new File([new Uint8Array([5, 5, 5])], 'w.bin')
    const sha = await hashBlobSha256(file)
    const completeBodies: Array<Record<string, unknown> | null> = []
    stubFetch([
      ['/init-upload', () => stubResponse({ uploadUrl: 'https://s3.test/put', uploadId: UPLOAD_ID, blobKey: `uploads/org1/${sha}/${UPLOAD_ID}` }, { status: 200 })],
      ['/complete', (body) => {
        completeBodies.push(body)
        return completeBodies.length === 1
          ? stubResponse({ code: 'core.INTERNAL', message: 'boom' }, { status: 500 })
          : stubResponse({ blob: { sha256: sha, size: file.size, originalPath: file.name } }, { status: 200 })
      }],
    ])
    FakeXHR.handler = (xhr) => xhr.respond(200, '"etag"')
    const res = await uploadBlob(file, 'org1')
    expect(res).toEqual({ sha256: sha, blobKey: `blobs/${sha}` })
    expect(FakeXHR.instances).toHaveLength(1)
    expect(completeBodies).toHaveLength(2)
    expect(completeBodies.every((b) => b?.uploadId === UPLOAD_ID)).toBe(true)
  })

  it('single-PUT: a 4xx complete failure is not retried', async () => {
    const file = new File([new Uint8Array([8])], 'w.bin')
    const sha = await hashBlobSha256(file)
    let completes = 0
    stubFetch([
      ['/init-upload', () => stubResponse({ uploadUrl: 'https://s3.test/put', uploadId: UPLOAD_ID, blobKey: `uploads/org1/${sha}/${UPLOAD_ID}` }, { status: 200 })],
      ['/complete', () => { completes++; return stubResponse({ code: 'artifact-storage.BLOB_HASH_MISMATCH', message: 'hash mismatch' }, { status: 422 }) }],
    ])
    FakeXHR.handler = (xhr) => xhr.respond(200, '"etag"')
    await expect(uploadBlob(file, 'org1')).rejects.toMatchObject({ status: 422 })
    expect(completes).toBe(1)
    expect(FakeXHR.instances).toHaveLength(1)
  })

  it('multipart: init exists:true skips upload and complete, returns canonical', async () => {
    const file = new File([new Uint8Array(MULTIPART_THRESHOLD)], 'big.bin')
    const sha = await hashBlobSha256(file)
    const f = stubFetch([
      ['/multipart/init', () => stubResponse({ uploadId: null, key: `blobs/${sha}`, partSize: UPLOAD_PART_SIZE, exists: true }, { status: 200 })],
      ['/multipart/sign-parts', () => stubResponse({ urls: [] }, { status: 200 })],
      ['/multipart/complete', () => stubResponse({ blob: { sha256: sha, size: file.size, originalPath: file.name } }, { status: 200 })],
      ['/complete', () => stubResponse({ blob: { sha256: sha, size: file.size, originalPath: file.name } }, { status: 200 })],
    ])
    FakeXHR.handler = (xhr) => xhr.respond(200, '"etag"')
    const res = await uploadBlob(file, 'org1')
    expect(res).toEqual({ sha256: sha, blobKey: `blobs/${sha}` })
    expect(FakeXHR.instances).toHaveLength(0)
    expect(f.mock.calls.filter((c) => String(c[0]).includes('complete'))).toHaveLength(0)
    expect(f.mock.calls.filter((c) => String(c[0]).includes('sign-parts'))).toHaveLength(0)
  })

  it('multipart: complete 409 re-inits — exists:true returns canonical without single-shot complete', async () => {
    const file = new File([new Uint8Array(MULTIPART_THRESHOLD)], 'big.bin')
    const sha = await hashBlobSha256(file)
    const staging = `uploads/org1/${sha}/${UPLOAD_ID}`
    const uploadId = 'mock-s3-session'
    let inits = 0
    const urls: string[] = []
    const f = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      urls.push(url)
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null
      if (url.includes('/multipart/init')) {
        inits++
        return inits === 1
          ? stubResponse({ uploadId, key: staging, partSize: UPLOAD_PART_SIZE, exists: false }, { status: 200 })
          : stubResponse({ uploadId: null, key: `blobs/${sha}`, partSize: UPLOAD_PART_SIZE, exists: true }, { status: 200 })
      }
      if (url.includes('/multipart/sign-parts')) {
        const partNumbers = (body?.partNumbers ?? []) as number[]
        return stubResponse({ urls: partNumbers.map((n) => ({ partNumber: n, url: `https://s3.test/part/${n}` })) }, { status: 200 })
      }
      if (url.includes('/multipart/complete')) return stubResponse({ code: 'artifact-storage.BLOB_ALREADY_EXISTS', message: 'exists' }, { status: 409 })
      return stubResponse({ code: 'test.NOT_FOUND', message: `no stub for ${url}` }, { status: 404 })
    })
    globalThis.fetch = f as unknown as typeof fetch
    FakeXHR.handler = (xhr) => xhr.respond(200, `"etag-${xhr.url.split('/').pop()}"`)
    const res = await uploadBlob(file, 'org1')
    expect(res).toEqual({ sha256: sha, blobKey: `blobs/${sha}` })
    expect(inits).toBe(2)
    expect(urls.some((u) => u.includes('/artifacts/blobs/complete'))).toBe(false)
    expect(localStorage.getItem(`togence:mpu:${sha}`)).toBeNull()
  })

  it('multipart: transient complete failure keeps resume; next call dedups via re-init exists:true', async () => {
    const file = new File([new Uint8Array(MULTIPART_THRESHOLD)], 'big.bin')
    const sha = await hashBlobSha256(file)
    const staging = `uploads/org1/${sha}/${UPLOAD_ID}`
    const uploadId = 'mock-s3-session'
    let inits = 0
    const f = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null
      if (url.includes('/multipart/list-parts')) return stubResponse({ code: 'artifact-storage.MULTIPART_UPLOAD_NOT_FOUND', message: 'gone' }, { status: 404 })
      if (url.includes('/multipart/init')) {
        inits++
        return inits === 1
          ? stubResponse({ uploadId, key: staging, partSize: UPLOAD_PART_SIZE, exists: false }, { status: 200 })
          : stubResponse({ uploadId: null, key: `blobs/${sha}`, partSize: UPLOAD_PART_SIZE, exists: true }, { status: 200 })
      }
      if (url.includes('/multipart/sign-parts')) {
        const partNumbers = (body?.partNumbers ?? []) as number[]
        return stubResponse({ urls: partNumbers.map((n) => ({ partNumber: n, url: `https://s3.test/part/${n}` })) }, { status: 200 })
      }
      if (url.includes('/multipart/complete')) return stubResponse({ code: 'core.INTERNAL', message: 'boom' }, { status: 500 })
      return stubResponse({ code: 'test.NOT_FOUND', message: `no stub for ${url}` }, { status: 404 })
    })
    globalThis.fetch = f as unknown as typeof fetch
    FakeXHR.handler = (xhr) => xhr.respond(200, `"etag-${xhr.url.split('/').pop()}"`)
    await expect(uploadBlob(file, 'org1')).rejects.toMatchObject({ status: 500 })
    expect(localStorage.getItem(`togence:mpu:${sha}`)).not.toBeNull()
    const xhrAfterFirst = FakeXHR.instances.length
    expect(xhrAfterFirst).toBeGreaterThan(0)
    const res = await uploadBlob(file, 'org1')
    expect(res).toEqual({ sha256: sha, blobKey: `blobs/${sha}` })
    expect(inits).toBe(2)
    expect(FakeXHR.instances).toHaveLength(xhrAfterFirst)
    expect(localStorage.getItem(`togence:mpu:${sha}`)).toBeNull()
  })

  it('multipart: stale resume with a pre-staging canonical key is discarded on list-parts 400', async () => {
    const file = new File([new Uint8Array(MULTIPART_THRESHOLD)], 'big.bin')
    const sha = await hashBlobSha256(file)
    const staging = `uploads/org1/${sha}/${UPLOAD_ID}`
    const uploadId = 'mock-fresh-session'
    localStorage.setItem(`togence:mpu:${sha}`, JSON.stringify({ uploadId: 'legacy-session', key: `blobs/${sha}`, partSize: UPLOAD_PART_SIZE, etagByPart: {} }))
    const completeBodies: Array<Record<string, unknown> | null> = []
    const f = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null
      if (url.includes('/multipart/list-parts')) return stubResponse({ code: 'core.INVALID_ARGUMENT', message: 'bad key' }, { status: 400 })
      if (url.includes('/multipart/init')) return stubResponse({ uploadId, key: staging, partSize: UPLOAD_PART_SIZE, exists: false }, { status: 200 })
      if (url.includes('/multipart/sign-parts')) {
        const partNumbers = (body?.partNumbers ?? []) as number[]
        return stubResponse({ urls: partNumbers.map((n) => ({ partNumber: n, url: `https://s3.test/part/${n}` })) }, { status: 200 })
      }
      if (url.includes('/multipart/complete')) {
        completeBodies.push(body)
        return stubResponse({ blob: { sha256: sha, size: file.size, originalPath: file.name } }, { status: 200 })
      }
      return stubResponse({ code: 'test.NOT_FOUND', message: `no stub for ${url}` }, { status: 404 })
    })
    globalThis.fetch = f as unknown as typeof fetch
    FakeXHR.handler = (xhr) => xhr.respond(200, `"etag-${xhr.url.split('/').pop()}"`)
    const res = await uploadBlob(file, 'org1')
    expect(res).toEqual({ sha256: sha, blobKey: `blobs/${sha}` })
    expect(completeBodies).toHaveLength(1)
    expect(completeBodies[0]).toMatchObject({ uploadId, key: staging, sha256: sha })
  })

  it('single-PUT: init exists:false without a uuid uploadId fails closed before PUT/complete', async () => {
    const file = new File([new Uint8Array([6, 6])], 'w.bin')
    const sha = await hashBlobSha256(file)
    for (const badUploadId of [null, 'not-a-uuid'] as const) {
      FakeXHR.instances = []
      const f = stubFetch([
        ['/init-upload', () => stubResponse({ uploadUrl: 'https://s3.test/put', uploadId: badUploadId, blobKey: `uploads/org1/${sha}/x`, exists: false }, { status: 200 })],
        ['/complete', () => stubResponse({ blob: { sha256: sha, size: file.size, originalPath: file.name } }, { status: 200 })],
      ])
      FakeXHR.handler = (xhr) => xhr.respond(200, '"etag"')
      await expect(uploadBlob(file, 'org1')).rejects.toMatchObject({ code: 'UPLOAD_FAILED' })
      expect(FakeXHR.instances).toHaveLength(0)
      expect(f.mock.calls.filter((c) => String(c[0]).includes('/complete'))).toHaveLength(0)
    }
  })

  it('single-PUT: complete retry 404 after a transient failure re-probes init — exists:true returns canonical', async () => {
    const file = new File([new Uint8Array([4, 2])], 'w.bin')
    const sha = await hashBlobSha256(file)
    let inits = 0
    let completes = 0
    stubFetch([
      ['/init-upload', () => {
        inits++
        return inits === 1
          ? stubResponse({ uploadUrl: 'https://s3.test/put', uploadId: UPLOAD_ID, requiredHeaders: {}, blobKey: `uploads/org1/${sha}/${UPLOAD_ID}`, exists: false }, { status: 200 })
          : stubResponse({ uploadUrl: null, uploadId: null, requiredHeaders: {}, blobKey: `blobs/${sha}`, exists: true }, { status: 200 })
      }],
      ['/complete', () => {
        completes++
        return completes === 1
          ? stubResponse({ code: 'core.INTERNAL', message: 'boom' }, { status: 500 })
          : stubResponse({ code: 'artifact-storage.BLOB_NOT_FOUND', message: 'staging gone' }, { status: 404 })
      }],
    ])
    FakeXHR.handler = (xhr) => xhr.respond(200, '"etag"')
    const res = await uploadBlob(file, 'org1')
    expect(res).toEqual({ sha256: sha, blobKey: `blobs/${sha}` })
    expect(inits).toBe(2)
    expect(completes).toBe(2)
    expect(FakeXHR.instances).toHaveLength(1)
  })

  it('single-PUT: complete retry 404 after a transient failure re-probes init — exists:false throws the 404', async () => {
    const file = new File([new Uint8Array([4, 3])], 'w.bin')
    const sha = await hashBlobSha256(file)
    let inits = 0
    let completes = 0
    stubFetch([
      ['/init-upload', () => {
        inits++
        return inits === 1
          ? stubResponse({ uploadUrl: 'https://s3.test/put', uploadId: UPLOAD_ID, requiredHeaders: {}, blobKey: `uploads/org1/${sha}/${UPLOAD_ID}`, exists: false }, { status: 200 })
          : stubResponse({ uploadUrl: 'https://s3.test/put2', uploadId: '22222222-3333-4444-8555-666666666666', requiredHeaders: {}, blobKey: `uploads/org1/${sha}/22222222-3333-4444-8555-666666666666`, exists: false }, { status: 200 })
      }],
      ['/complete', () => {
        completes++
        return completes === 1
          ? stubResponse({ code: 'core.INTERNAL', message: 'boom' }, { status: 500 })
          : stubResponse({ code: 'artifact-storage.BLOB_NOT_FOUND', message: 'staging gone' }, { status: 404 })
      }],
    ])
    FakeXHR.handler = (xhr) => xhr.respond(200, '"etag"')
    await expect(uploadBlob(file, 'org1')).rejects.toMatchObject({ status: 404 })
    expect(inits).toBe(2)
    expect(completes).toBe(2)
    expect(FakeXHR.instances).toHaveLength(1)
  })

  it('multipart: complete 409 re-init probe exists:false throws the original 409', async () => {
    const file = new File([new Uint8Array(MULTIPART_THRESHOLD)], 'big.bin')
    const sha = await hashBlobSha256(file)
    const staging = `uploads/org1/${sha}/${UPLOAD_ID}`
    const staging2 = `uploads/org1/${sha}/22222222-3333-4444-8555-666666666666`
    const uploadId = 'mock-s3-session'
    let inits = 0
    const urls: string[] = []
    const f = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      urls.push(url)
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null
      if (url.includes('/multipart/init')) {
        inits++
        return inits === 1
          ? stubResponse({ uploadId, key: staging, partSize: UPLOAD_PART_SIZE, exists: false }, { status: 200 })
          : stubResponse({ uploadId: 'mock-other-session', key: staging2, partSize: UPLOAD_PART_SIZE, exists: false }, { status: 200 })
      }
      if (url.includes('/multipart/sign-parts')) {
        const partNumbers = (body?.partNumbers ?? []) as number[]
        return stubResponse({ urls: partNumbers.map((n) => ({ partNumber: n, url: `https://s3.test/part/${n}` })) }, { status: 200 })
      }
      if (url.includes('/multipart/complete')) return stubResponse({ code: 'artifact-storage.BLOB_ALREADY_EXISTS', message: 'exists' }, { status: 409 })
      return stubResponse({ code: 'test.NOT_FOUND', message: `no stub for ${url}` }, { status: 404 })
    })
    globalThis.fetch = f as unknown as typeof fetch
    FakeXHR.handler = (xhr) => xhr.respond(200, `"etag-${xhr.url.split('/').pop()}"`)
    await expect(uploadBlob(file, 'org1')).rejects.toMatchObject({ status: 409 })
    expect(inits).toBe(2)
    expect(urls.some((u) => u.includes('/artifacts/blobs/complete'))).toBe(false)
    expect(localStorage.getItem(`togence:mpu:${sha}`)).not.toBeNull()
  })
})
