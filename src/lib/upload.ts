// Upload pipeline — content-addressed blob upload orchestration. React-free.
//   1. sha256 computed in a Web Worker (hash.worker.ts → hash.ts, incremental
//      64 MiB slices — GB-scale files never materialize whole in memory).
//   2. < MULTIPART_THRESHOLD → init-upload → one presigned XHR PUT → complete.
//      ≥ → multipart init → batched sign-parts (≤8, URLs are short-lived — never
//      presign everything upfront) → pooled part PUTs (Blob.slice, zero copy;
//      ETag comes back in the PUT response header, passed through verbatim) →
//      complete. Resume state persists to localStorage `togence:mpu:{sha256}` as
//      parts land; on restart the server's list-parts is authoritative.
//   Control-plane calls go through resources/artifacts (apiFetch); presigned PUTs
//   are raw XHR — that's the design (upload progress + abort + ETag header).
import { ApiError } from '@/lib/api'
import { MAX_UPLOAD_BYTES, MULTIPART_THRESHOLD, UPLOAD_PART_CONCURRENCY, UPLOAD_PART_SIZE } from '@/lib/constants'
import { hashBlobSha256 } from '@/lib/hash'
import { mpuKey } from '@/lib/storageKeys'
import {
  abortMultipartUpload,
  completeBlobUpload,
  completeMultipartUpload,
  initBlobUpload,
  initMultipartUpload,
  listMultipartParts,
  signMultipartParts,
} from '@/lib/resources/artifacts'

export interface UploadProgress {
  phase: 'hashing' | 'uploading'
  pct: number
}

export class UploadError extends Error {
  code: string
  status?: number

  constructor(code: string, message: string, status?: number) {
    super(message)
    this.name = 'UploadError'
    this.code = code
    if (status !== undefined) this.status = status
  }
}

export type UploadResult = { sha256: string; blobKey: string }

// Resume entry persisted under localStorage `togence:mpu:{sha256}` — lets an
// interrupted multipart upload skip parts the server already holds.
type ResumeEntry = {
  uploadId: string
  key: string
  partSize: number
  etagByPart: Record<number, string>
}

const SINGLE_PUT_RETRIES = 2 // total attempts ≤ 3
const PART_RETRIES = 3
const SIGN_BATCH_SIZE = 8 // presigned part URLs expire — sign in batches as we go

function abortError(): DOMException {
  return new DOMException('Aborted', 'AbortError')
}

function isAbort(e: unknown): boolean {
  return e instanceof DOMException && e.name === 'AbortError'
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw abortError()
}

export async function uploadBlob(
  file: File,
  orgId: string,
  opts?: { signal?: AbortSignal; onProgress?: (p: UploadProgress) => void },
): Promise<UploadResult> {
  const { signal, onProgress } = opts ?? {}
  throwIfAborted(signal)
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new UploadError('FILE_TOO_LARGE', `File exceeds the ${Math.floor(MAX_UPLOAD_BYTES / 1024 ** 3)} GiB upload limit`)
  }
  const sha256 = await hashFile(file, signal, (pct) => onProgress?.({ phase: 'hashing', pct }))
  throwIfAborted(signal)
  if (file.size < MULTIPART_THRESHOLD) {
    return singlePutUpload(file, orgId, sha256, signal, onProgress)
  }
  return multipartUpload(file, orgId, sha256, signal, onProgress)
}

// ── Hashing ──

// Worker path keeps hashing off the UI thread; the pure loop (hash.ts) is the
// fallback where Worker is unavailable (e.g. test environments).
function hashFile(file: File, signal: AbortSignal | undefined, onPct: (pct: number) => void): Promise<string> {
  if (typeof Worker === 'undefined') {
    return hashBlobSha256(file, { signal, onProgress: onPct })
  }
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./hash.worker.ts', import.meta.url), { type: 'module' })
    let settled = false
    const onAbort = () => finish(() => reject(abortError()))
    function finish(done: () => void): void {
      if (settled) return
      settled = true
      signal?.removeEventListener('abort', onAbort)
      worker.terminate()
      done()
    }
    signal?.addEventListener('abort', onAbort)
    worker.onmessage = (e: MessageEvent) => {
      const msg = e.data as { type: string; pct?: number; hex?: string; message?: string }
      if (msg.type === 'progress' && typeof msg.pct === 'number') {
        onPct(msg.pct)
      } else if (msg.type === 'done' && typeof msg.hex === 'string') {
        const hex = msg.hex
        finish(() => resolve(hex))
      } else if (msg.type === 'error') {
        finish(() => reject(new UploadError('UPLOAD_FAILED', msg.message ?? 'Hashing failed')))
      }
    }
    worker.onerror = () => finish(() => reject(new UploadError('UPLOAD_FAILED', 'Hash worker failed')))
    if (signal?.aborted) {
      onAbort()
      return
    }
    worker.postMessage({ file })
  })
}

// ── Presigned PUT (single + per-part) ──

function xhrPut(
  url: string,
  body: Blob,
  signal: AbortSignal | undefined,
  onBytes?: (loaded: number) => void,
  headers?: Record<string, string>,
): Promise<{ status: number; etag: string | null }> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError())
      return
    }
    const xhr = new XMLHttpRequest()
    const onAbort = () => xhr.abort()
    const cleanup = () => signal?.removeEventListener('abort', onAbort)
    xhr.upload.onprogress = (e) => onBytes?.(e.loaded)
    xhr.onload = () => {
      cleanup()
      resolve({ status: xhr.status, etag: xhr.getResponseHeader('ETag') })
    }
    xhr.onerror = () => {
      cleanup()
      reject(new UploadError('UPLOAD_FAILED', 'Network error during upload'))
    }
    xhr.onabort = () => {
      cleanup()
      reject(abortError())
    }
    xhr.open('PUT', url)
    // The init response's requiredHeaders are bound into the URL's signature
    // (write-once overwrite:deny) — they must be echoed verbatim or the
    // store rejects the PUT with a signature mismatch.
    for (const [name, value] of Object.entries(headers ?? {})) xhr.setRequestHeader(name, value)
    signal?.addEventListener('abort', onAbort)
    xhr.send(body)
  })
}

// Retries only network errors (no status) and 5xx — a 4xx is a definitive refusal,
// never retried. AbortError always propagates immediately.
async function putWithRetry(
  url: string,
  body: Blob,
  signal: AbortSignal | undefined,
  onBytes: ((loaded: number) => void) | undefined,
  maxRetries: number,
  headers?: Record<string, string>,
): Promise<string | null> {
  for (let attempt = 0; ; attempt++) {
    try {
      const { status, etag } = await xhrPut(url, body, signal, onBytes, headers)
      if (status >= 200 && status < 300) return etag
      throw new UploadError('UPLOAD_FAILED', `Upload failed with status ${status}`, status)
    } catch (e) {
      if (isAbort(e)) throw e
      const retryable = e instanceof UploadError && (e.status === undefined || (e.status >= 500 && e.status < 600))
      if (!retryable || attempt >= maxRetries) throw e
    }
  }
}

// ── Single PUT ──

async function singlePutUpload(
  file: File,
  orgId: string,
  sha256: string,
  signal: AbortSignal | undefined,
  onProgress: ((p: UploadProgress) => void) | undefined,
): Promise<UploadResult> {
  const init = await initBlobUpload(orgId, sha256)
  throwIfAborted(signal)
  if (init.exists === true) {
    // Dedup: the blob is already in the store — the backend refuses to sign
    // a PUT for a live key (write-once), so skip the PUT and just complete.
    await completeBlobUpload(orgId, { sha256, size: file.size, originalPath: file.name })
    return { sha256, blobKey: init.blobKey }
  }
  if (!init.uploadUrl) throw new UploadError('UPLOAD_FAILED', 'init-upload returned no uploadUrl')
  try {
    await putWithRetry(
      init.uploadUrl,
      file,
      signal,
      (loaded) => onProgress?.({ phase: 'uploading', pct: file.size > 0 ? Math.min(100, Math.round((loaded / file.size) * 100)) : 100 }),
      SINGLE_PUT_RETRIES,
      init.requiredHeaders ?? {},
    )
  } catch (e) {
    if (isAbort(e)) throw e
    // The PUT is deny-conditional (write-once): a key that raced into
    // existence fails at the store with a 4xx. Re-init — exists:true means
    // the other uploader won; complete against the stored object. A fresh
    // URL for a still-absent key failing again is a real failure.
    const re = await initBlobUpload(orgId, sha256)
    if (re.exists !== true) throw e
    await completeBlobUpload(orgId, { sha256, size: file.size, originalPath: file.name })
    return { sha256, blobKey: re.blobKey }
  }
  throwIfAborted(signal)
  await completeBlobUpload(orgId, { sha256, size: file.size, originalPath: file.name })
  return { sha256, blobKey: init.blobKey }
}

// ── Multipart ──

function readResume(storageKey: string): ResumeEntry | null {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return null
    const p = JSON.parse(raw) as ResumeEntry
    if (
      !p ||
      typeof p.uploadId !== 'string' ||
      typeof p.key !== 'string' ||
      typeof p.partSize !== 'number' ||
      !(p.partSize > 0) ||
      !p.etagByPart ||
      typeof p.etagByPart !== 'object'
    ) {
      return null
    }
    return p
  } catch {
    return null
  }
}

function writeResume(storageKey: string, entry: ResumeEntry): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(entry))
  } catch {
    // ignore quota — resume is best-effort
  }
}

function clearResume(storageKey: string): void {
  try {
    localStorage.removeItem(storageKey)
  } catch {
    // ignore
  }
}

async function multipartUpload(
  file: File,
  orgId: string,
  sha256: string,
  signal: AbortSignal | undefined,
  onProgress: ((p: UploadProgress) => void) | undefined,
): Promise<UploadResult> {
  const storageKey = mpuKey(sha256)
  const etagByPart: Record<number, string> = {}
  let session: { uploadId: string; key: string; partSize: number } | null = null

  // Resume: a stored entry means a previous attempt got past init. list-parts is
  // the authority — 404 means the server-side upload expired → discard, re-init.
  const saved = readResume(storageKey)
  if (saved) {
    try {
      const serverParts = await listMultipartParts(orgId, { uploadId: saved.uploadId, key: saved.key })
      for (const p of serverParts) etagByPart[p.partNumber] = p.etag
      session = { uploadId: saved.uploadId, key: saved.key, partSize: saved.partSize }
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        clearResume(storageKey)
      } else {
        throw e
      }
    }
  }
  if (!session) {
    const init = await initMultipartUpload(orgId, { blobKey: sha256, sizeBytes: file.size, partSize: UPLOAD_PART_SIZE })
    if (init.exists === true) {
      // Dedup — same write-once gate as single-shot: skip the whole
      // multipart flow and complete against the stored object.
      await completeBlobUpload(orgId, { sha256, size: file.size, originalPath: file.name })
      return { sha256, blobKey: init.key }
    }
    if (!init.uploadId) throw new UploadError('UPLOAD_FAILED', 'multipart init returned no uploadId')
    session = { uploadId: init.uploadId, key: init.key, partSize: init.partSize }
  }
  const { uploadId, key, partSize } = session

  const partLength = (n: number): number => Math.min(partSize, file.size - (n - 1) * partSize)
  const totalParts = Math.ceil(file.size / partSize)
  const pending: number[] = []
  for (let n = 1; n <= totalParts; n++) if (etagByPart[n] === undefined) pending.push(n)

  // Uploading phase = bytes done / file.size; resumed parts count up front,
  // in-flight parts stream through `loaded` (reset on retry/failure).
  let resumedBytes = 0
  for (const k of Object.keys(etagByPart)) resumedBytes += partLength(Number(k))
  const loaded = new Map<number, number>()
  const report = () => {
    if (!onProgress) return
    let done = resumedBytes
    for (const v of loaded.values()) done += v
    onProgress({ phase: 'uploading', pct: Math.min(100, Math.round((done / file.size) * 100)) })
  }
  report()

  try {
    while (pending.length > 0) {
      throwIfAborted(signal)
      const batch = pending.splice(0, SIGN_BATCH_SIZE)
      const signed = await signMultipartParts(orgId, { uploadId, key, partNumbers: batch })
      const urlByPart = new Map(signed.map((s) => [s.partNumber, s.url]))
      // Fan out part PUTs over a small worker pool; first failure drains the
      // pool and propagates (in-flight XHRs still resolve/reject on their own).
      let firstErr: unknown
      let idx = 0
      const workers = Array.from({ length: Math.min(UPLOAD_PART_CONCURRENCY, batch.length) }, async () => {
        while (firstErr === undefined && idx < batch.length && !signal?.aborted) {
          const n = batch[idx++]!
          const url = urlByPart.get(n)
          if (!url) {
            firstErr = new UploadError('UPLOAD_FAILED', `sign-parts returned no url for part ${n}`)
            break
          }
          try {
            const slice = file.slice((n - 1) * partSize, Math.min(n * partSize, file.size))
            const etag = await putWithRetry(
              url,
              slice,
              signal,
              (b) => {
                loaded.set(n, b)
                report()
              },
              PART_RETRIES,
            )
            if (!etag) throw new UploadError('UPLOAD_FAILED', `Part ${n} upload returned no ETag`)
            etagByPart[n] = etag
            loaded.set(n, partLength(n))
            writeResume(storageKey, { uploadId, key, partSize, etagByPart })
          } catch (e) {
            loaded.delete(n)
            firstErr ??= e
          }
        }
      })
      await Promise.all(workers)
      if (firstErr !== undefined) throw firstErr
    }

    throwIfAborted(signal)
    const parts = Object.keys(etagByPart)
      .map(Number)
      .sort((a, b) => a - b)
      .map((n) => ({ partNumber: n, etag: etagByPart[n]! }))
    try {
      await completeMultipartUpload(orgId, { uploadId, key, sha256, size: file.size, originalPath: file.name, parts })
    } catch (e) {
      // The assemble is overwrite:deny (write-once): 409 means another
      // upload of this sha completed first — the stored object already
      // passed its hash verification. Register + meter via the single-shot
      // complete against the existing object.
      if (!(e instanceof ApiError && e.status === 409)) throw e
      await completeBlobUpload(orgId, { sha256, size: file.size, originalPath: file.name })
    }
    clearResume(storageKey)
    return { sha256, blobKey: key }
  } catch (e) {
    if (isAbort(e)) {
      // User-cancelled: tear down the server-side upload and drop resume state.
      clearResume(storageKey)
      void abortMultipartUpload(orgId, { uploadId, key }).catch(() => {})
    }
    throw e
  }
}
