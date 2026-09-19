// Hash equivalence — the incremental chunked loop (hash.ts, driven by the worker
// in production) must produce exactly the WebCrypto one-shot digest it replaced.
import { describe, expect, it } from 'vitest'
import { HASH_CHUNK_BYTES, hashBlobSha256 } from './hash'

async function subtleHex(data: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function patterned(size: number): Uint8Array {
  const u8 = new Uint8Array(size)
  for (let i = 0; i < size; i++) u8[i] = i % 251
  return u8
}

describe('hashBlobSha256 — incremental == crypto.subtle one-shot', () => {
  it('empty file', async () => {
    const file = new File([], 'empty.bin')
    const hex = await hashBlobSha256(file)
    expect(hex).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
    expect(hex).toBe(await subtleHex(new Uint8Array(0)))
  })

  it('small single-chunk file', async () => {
    const data = new TextEncoder().encode('hello weights')
    const hex = await hashBlobSha256(new File([data], 'w.bin'))
    expect(hex).toBe(await subtleHex(data))
  })

  it('multi-chunk via small chunkSize', async () => {
    const data = patterned(4096)
    const file = new File([data], 'w.bin')
    const hex = await hashBlobSha256(file, { chunkSize: 256 })
    expect(hex).toBe(await subtleHex(data))
  })

  it('chunk-boundary-exact file', async () => {
    const data = patterned(512)
    const file = new File([data], 'w.bin')
    expect(await hashBlobSha256(file, { chunkSize: 256 })).toBe(await subtleHex(data))
  })

  it('>64 MiB spans multiple real chunks', async () => {
    const data = patterned(HASH_CHUNK_BYTES + 123)
    const file = new File([data], 'big.bin')
    const pcts: number[] = []
    const hex = await hashBlobSha256(file, { onProgress: (p) => pcts.push(p) })
    expect(hex).toBe(await subtleHex(data))
    expect(pcts.length).toBeGreaterThanOrEqual(2)
    expect(pcts[pcts.length - 1]).toBe(100)
  })
})
