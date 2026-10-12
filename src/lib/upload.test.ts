// uploadBlob — FILE_TOO_LARGE gate, single-PUT retry classification, abort, and
// the multipart happy path. fetch is stubbed for control-plane calls (apiFetch);
// XMLHttpRequest is faked for the presigned PUT legs. jsdom has no Worker, so
// hashing exercises the hash.ts fallback loop.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { hashBlobSha256 } from './hash'
import { MAX_UPLOAD_BYTES, MULTIPART_THRESHOLD, UPLOAD_PART_SIZE } from './constants'
import { uploadBlob } from './upload'

function jsonRes(status: number, json: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (n: string) => (n.toLowerCase() === 'content-type' ? 'application/json' : null) },
    json: async () => json,
  } as unknown as Response
}

class FakeXHR {
  static instances: FakeXHR[] = []
  static handler: (xhr: FakeXHR, body: Blob) => void = () => {}

  upload: { onprogress: ((e: { loaded: number; total: number }) => void) | null } = { onprogress: null }
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  onabort: (() => void) | null = null
  status = 0
  url = ''
  requestHeaders = new Map<string, string>()
  private respHeaders = new Map<string, string>()

  open(_method: string, url: string): void {
    this.url = url
  }
  setRequestHeader(name: string, value: string): void {
    this.requestHeaders.set(name.toLowerCase(), value)
  }
  getResponseHeader(name: string): string | null {
    return this.respHeaders.get(name.toLowerCase()) ?? null
  }
  send(body: Blob): void {
    FakeXHR.instances.push(this)
    FakeXHR.handler(this, body)
  }
  abort(): void {
    this.onabort?.()
  }
  emitProgress(loaded: number, total = loaded): void {
    this.upload.onprogress?.({ loaded, total })
  }
  respond(status: number, etag?: string): void {
    this.status = status
    if (etag !== undefined) this.respHeaders.set('etag', etag)
    this.onload?.()
  }
}

type FetchHandler = (body: Record<string, unknown> | null, url: string) => Response

function stubFetch(handlers: [match: string, fn: FetchHandler][]): ReturnType<typeof vi.fn> {
  const f = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = String(input)
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null
    for (const [match, fn] of handlers) {
      if (url.includes(match)) return fn(body, url)
    }
    return jsonRes(404, { code: 'test.NOT_FOUND', message: `no stub for ${url}` })
  })
  globalThis.fetch = f as unknown as typeof fetch
  return f
}

describe('uploadBlob', () => {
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
    stubFetch([
      ['/init-upload', () => jsonRes(200, { uploadUrl: 'https://s3.test/put', blobKey: `blobs/${sha}` })],
      ['/complete', () => jsonRes(200, { blob: { sha256: sha, size: file.size, originalPath: file.name } })],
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
    expect(FakeXHR.instances).toHaveLength(2)
    expect(progress.some((p) => p.phase === 'hashing')).toBe(true)
    expect(progress.some((p) => p.phase === 'uploading' && p.pct === 100)).toBe(true)
  })

  it('single-PUT: a 4xx is never retried', async () => {
    const file = new File([new Uint8Array([9])], 'w.bin')
    const sha = await hashBlobSha256(file)
    stubFetch([['/init-upload', () => jsonRes(200, { uploadUrl: 'https://s3.test/put', blobKey: `blobs/${sha}` })]])
    FakeXHR.handler = (xhr) => xhr.respond(403)
    await expect(uploadBlob(file, 'org1')).rejects.toMatchObject({ code: 'UPLOAD_FAILED', status: 403 })
    expect(FakeXHR.instances).toHaveLength(1)
  })

  it('single-PUT: echoes the init response requiredHeaders verbatim on the PUT', async () => {
    const file = new File([new Uint8Array([1])], 'w.bin')
    const sha = await hashBlobSha256(file)
    stubFetch([
      ['/init-upload', () => jsonRes(200, { uploadUrl: 'https://s3.test/put', requiredHeaders: { 'x-oss-forbid-overwrite': 'true' }, blobKey: `blobs/${sha}` })],
      ['/complete', () => jsonRes(200, { blob: { sha256: sha, size: file.size, originalPath: file.name } })],
    ])
    FakeXHR.handler = (xhr) => xhr.respond(200, '"etag"')
    await uploadBlob(file, 'org1')
    expect(FakeXHR.instances[0]!.requestHeaders.get('x-oss-forbid-overwrite')).toBe('true')
  })

  it('single-PUT: a deny-tripped PUT re-inits — exists:true completes against the stored object', async () => {
    const file = new File([new Uint8Array([7])], 'w.bin')
    const sha = await hashBlobSha256(file)
    let inits = 0
    const f = stubFetch([
      [
        '/init-upload',
        () => {
          inits++
          // First init signs a fresh URL; the re-init after the deny-trip
          // answers the dedup shape (another uploader won the race).
          return jsonRes(200, inits === 1 ? { uploadUrl: 'https://s3.test/put', requiredHeaders: {}, blobKey: `blobs/${sha}` } : { uploadUrl: null, requiredHeaders: {}, blobKey: `blobs/${sha}`, exists: true })
        },
      ],
      ['/complete', () => jsonRes(200, { blob: { sha256: sha, size: file.size, originalPath: file.name } })],
    ])
    FakeXHR.handler = (xhr) => xhr.respond(409) // store refuses the overwrite
    const res = await uploadBlob(file, 'org1')
    expect(res).toEqual({ sha256: sha, blobKey: `blobs/${sha}` })
    expect(inits).toBe(2)
    // complete ran once, against the stored object
    expect(f.mock.calls.filter((c) => String(c[0]).includes('/complete'))).toHaveLength(1)
  })

  it('abort during the PUT aborts the XHR and rejects AbortError', async () => {
    const file = new File([new Uint8Array([9])], 'w.bin')
    const sha = await hashBlobSha256(file)
    const f = stubFetch([['/init-upload', () => jsonRes(200, { uploadUrl: 'https://s3.test/put', blobKey: `blobs/${sha}` })]])
    const ac = new AbortController()
    FakeXHR.handler = () => ac.abort()
    await expect(uploadBlob(file, 'org1', { signal: ac.signal })).rejects.toMatchObject({ name: 'AbortError' })
    // complete must not run after an aborted PUT
    expect(f.mock.calls.every((c) => !String(c[0]).includes('/complete'))).toBe(true)
  })

  it('multipart: init → batched sign-parts → part PUTs → complete; resume entry cleared', async () => {
    const file = new File([new Uint8Array(MULTIPART_THRESHOLD)], 'big.bin') // exactly at threshold → multipart
    const sha = await hashBlobSha256(file)
    const uploadId = 'mock-abc123'
    const key = `blobs/${sha}`
    const calls: { url: string; body: Record<string, unknown> | null }[] = []
    const f = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null
      calls.push({ url, body })
      if (url.includes('/multipart/init')) return jsonRes(200, { uploadId, key, partSize: UPLOAD_PART_SIZE })
      if (url.includes('/multipart/sign-parts')) {
        const partNumbers = (body?.partNumbers ?? []) as number[]
        return jsonRes(200, { urls: partNumbers.map((n) => ({ partNumber: n, url: `https://s3.test/part/${n}` })) })
      }
      if (url.includes('/multipart/complete')) return jsonRes(200, { blob: { sha256: sha, size: file.size, originalPath: file.name } })
      return jsonRes(404, { code: 'test.NOT_FOUND', message: `no stub for ${url}` })
    })
    globalThis.fetch = f as unknown as typeof fetch
    FakeXHR.handler = (xhr) => {
      xhr.emitProgress(1, 1)
      xhr.respond(200, `"etag-${xhr.url.split('/').pop()}"`)
    }
    const progress: { phase: string; pct: number }[] = []
    const res = await uploadBlob(file, 'org1', { onProgress: (p) => progress.push(p) })

    expect(res).toEqual({ sha256: sha, blobKey: key })
    const totalParts = Math.ceil(file.size / UPLOAD_PART_SIZE)
    expect(FakeXHR.instances).toHaveLength(totalParts)
    // no resume entry → list-parts is never consulted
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
})
