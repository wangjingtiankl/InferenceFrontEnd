// Incremental SHA-256 over a Blob in fixed-size slices — memory stays O(chunkSize)
// regardless of file size (the previous one-shot crypto.subtle.digest needed the
// whole file buffered, which crashed on multi-GB weights). Shared by the hashing
// Web Worker (hash.worker.ts) and the no-Worker fallback in upload.ts; pure and
// directly testable.
import { createSHA256 } from 'hash-wasm'

export const HASH_CHUNK_BYTES = 64 * 1024 * 1024

export async function hashBlobSha256(
  blob: Blob,
  opts?: { chunkSize?: number; signal?: AbortSignal; onProgress?: (pct: number) => void },
): Promise<string> {
  const chunkSize = opts?.chunkSize ?? HASH_CHUNK_BYTES
  const hasher = await createSHA256()
  hasher.init()
  if (blob.size === 0) {
    opts?.onProgress?.(100)
    return hasher.digest('hex')
  }
  let offset = 0
  while (offset < blob.size) {
    if (opts?.signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    const end = Math.min(offset + chunkSize, blob.size)
    const buf = await blob.slice(offset, end).arrayBuffer()
    if (buf.byteLength === 0) break
    hasher.update(new Uint8Array(buf))
    offset = end
    opts?.onProgress?.(Math.min(100, Math.round((offset / blob.size) * 100)))
  }
  return hasher.digest('hex')
}
