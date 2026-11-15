// downloadPresignedBlob — the customer egress leg (gh #198).
//
// Why this leaf exists at all: the backend (SaasKit 2.4.0) signs no
// response-content-disposition, so the bucket object's own name is
// `blobs/{sha256}` and `originalPath` is the only human filename on the wire.
// A direct <a href> to the presigned URL would land every download as 64 hex
// chars — so this suite pins the Blob-URL anchor with `a.download = filename`
// as the CONTRACT, not an implementation detail. Pinned with it:
//   - credentials:'omit' — the authorization is the signed URL itself; the
//     session cookie must not ride to the bucket (gatewayFetch's discipline).
//   - an AbortError passes through as-is, both the pre-aborted check and a
//     fetch that rejects with one — never wrapped in PresignDownloadError.
//   - the two failure codes: PRESIGN_NETWORK (fetch threw, no status — CORS
//     and outage are indistinguishable there) and PRESIGN_STATUS (non-ok,
//     carrying the status).
//   - the stream is consumed chunk by chunk and onBytes sees the cumulative
//     byte count against the declared content-length (0 = unknown).
//   - remove + revoke wait out the 1000ms handoff window after the click —
//     0ms reproduces a cancelled download on Chromium (source comment), so
//     the delay itself is part of the contract.
//
// Streaming responses come from sseResponse — the one shared getReader()-body
// double in src/test/fetch-stub.ts (stubResponse carries no body); its
// `data: <frame>\n\n` framing just gives the test deterministic chunk sizes.
// Fake timers run for the whole suite so the module's 1000ms cleanup timer is
// never a live real timer leaking into a neighbouring test.
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { downloadPresignedBlob, PresignDownloadError } from './presign-download'
import { mockFetchError, sseResponse } from '@/test/fetch-stub'

const PRESIGN_URL = 'https://bucket.test/blobs/9f86d081882cfa6a?sig=1'

describe('downloadPresignedBlob', () => {
  const origFetch = globalThis.fetch
  const origCreateObjectURL = URL.createObjectURL
  const origRevokeObjectURL = URL.revokeObjectURL
  let createObjectURL: MockInstance
  let revokeObjectURL: MockInstance
  let clickSpy: MockInstance

  beforeEach(() => {
    document.body.innerHTML = ''
    // jsdom implements no object-URL registry — these two seams (restored in
    // afterEach, also when jsdom has nothing there) are the suite's only way
    // to observe the assembled Blob and the revoke.
    createObjectURL = vi.fn(() => 'blob:presign-test')
    revokeObjectURL = vi.fn()
    URL.createObjectURL = createObjectURL as unknown as typeof URL.createObjectURL
    URL.revokeObjectURL = revokeObjectURL as unknown as typeof URL.revokeObjectURL
    // Clicking an <a href> is navigation, which jsdom does not implement —
    // the suite only needs to know the anchor WAS clicked.
    clickSpy = vi.spyOn(HTMLElement.prototype, 'click').mockImplementation(() => {})
    vi.useFakeTimers()
  })

  afterEach(() => {
    globalThis.fetch = origFetch
    URL.createObjectURL = origCreateObjectURL as unknown as typeof URL.createObjectURL
    URL.revokeObjectURL = origRevokeObjectURL as unknown as typeof URL.revokeObjectURL
    document.body.innerHTML = ''
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  function stubStream(frames: string[]): MockInstance {
    const f = vi.fn().mockResolvedValue(sseResponse(frames))
    globalThis.fetch = f as unknown as typeof fetch
    return f
  }

  it('sends a bare GET with credentials:"omit" — the session cookie must not ride to the bucket', async () => {
    const controller = new AbortController()
    const f = stubStream(['ok'])

    await downloadPresignedBlob(PRESIGN_URL, 'report.parquet', { signal: controller.signal })

    expect(f).toHaveBeenCalledTimes(1)
    expect(f).toHaveBeenCalledWith(PRESIGN_URL, expect.objectContaining({ method: 'GET', credentials: 'omit' }))
    const init = f.mock.calls[0]?.[1] as RequestInit | undefined
    expect(init?.signal).toBe(controller.signal)
  })

  it('an already-aborted signal throws AbortError before any network', async () => {
    const controller = new AbortController()
    controller.abort()
    const f = vi.fn()
    globalThis.fetch = f as unknown as typeof fetch

    const err = await downloadPresignedBlob(PRESIGN_URL, 'a.bin', { signal: controller.signal }).catch((e: unknown) => e)

    expect(err).toBeInstanceOf(DOMException)
    expect((err as DOMException).name).toBe('AbortError')
    expect(f).not.toHaveBeenCalled()
  })

  it('an AbortError rejecting out of fetch passes through unwrapped — never a PresignDownloadError', async () => {
    const abortErr = new DOMException('Aborted', 'AbortError')
    globalThis.fetch = vi.fn().mockRejectedValue(abortErr) as unknown as typeof fetch

    const err = await downloadPresignedBlob(PRESIGN_URL, 'a.bin').catch((e: unknown) => e)

    expect(err).toBe(abortErr)
    expect(err).not.toBeInstanceOf(PresignDownloadError)
  })

  it('a fetch that throws with no status (CORS, outage) is PRESIGN_NETWORK and status-less', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch')) as unknown as typeof fetch

    const err = await downloadPresignedBlob(PRESIGN_URL, 'a.bin').catch((e: unknown) => e)

    expect(err).toBeInstanceOf(PresignDownloadError)
    expect((err as PresignDownloadError).code).toBe('PRESIGN_NETWORK')
    expect((err as PresignDownloadError).status).toBeUndefined()
  })

  it('a non-ok answer is PRESIGN_STATUS carrying the status', async () => {
    globalThis.fetch = mockFetchError('signature expired', 403) as unknown as typeof fetch

    const err = await downloadPresignedBlob(PRESIGN_URL, 'a.bin').catch((e: unknown) => e)

    expect(err).toBeInstanceOf(PresignDownloadError)
    expect((err as PresignDownloadError).code).toBe('PRESIGN_STATUS')
    expect((err as PresignDownloadError).status).toBe(403)
    expect((err as Error).message).toContain('403')
  })

  it('streams chunk by chunk — onBytes sees the cumulative count against content-length (0 = unknown)', async () => {
    stubStream(['alpha', 'beta'])
    // sseResponse frames each payload as `data: <payload>\n\n`
    const enc = new TextEncoder()
    const first = enc.encode('data: alpha\n\n').byteLength
    const second = enc.encode('data: beta\n\n').byteLength
    const onBytes = vi.fn()

    await downloadPresignedBlob(PRESIGN_URL, 'weights.bin', { onBytes })

    expect(onBytes).toHaveBeenCalledTimes(2)
    expect(onBytes).toHaveBeenNthCalledWith(1, first, 0)
    expect(onBytes).toHaveBeenNthCalledWith(2, first + second, 0)
    const blob = createObjectURL.mock.calls[0]?.[0] as Blob | undefined
    expect(blob?.size).toBe(first + second)
  })

  it('the anchor carries the caller\'s filename — gh #198: the object on the wire is blobs/{sha256}, the file lands under its own name', async () => {
    stubStream(['x'])

    await downloadPresignedBlob(PRESIGN_URL, 'qwen3-14b-instruct.safetensors')

    const anchor = document.querySelector('a')
    expect(anchor).not.toBeNull()
    expect(anchor!.download).toBe('qwen3-14b-instruct.safetensors')
    expect(anchor!.href).toBe('blob:presign-test')
    expect(clickSpy).toHaveBeenCalled()
  })

  it('remove + revoke wait out the 1000ms handoff window — 0ms reads as cancelled on Chromium', async () => {
    stubStream(['x'])

    await downloadPresignedBlob(PRESIGN_URL, 'model.bin')
    const anchor = document.querySelector('a')
    expect(anchor).not.toBeNull()

    await vi.advanceTimersByTimeAsync(999)
    expect(document.body.contains(anchor!)).toBe(true)
    expect(revokeObjectURL).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    expect(document.body.contains(anchor!)).toBe(false)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:presign-test')
  })
})
