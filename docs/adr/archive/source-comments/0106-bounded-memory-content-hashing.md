---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0106-bounded-memory-content-hashing.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f8ad35e0c5d5910f17a5e11f8b88e1178928e4daa0e0048071852d4b3fdaa184
---

# Frontend ADR-0106: Bounded-memory content hashing

## Context

Upload hashing must work for multi-gigabyte model weights without blocking the UI or buffering the whole file.

## Decision

Hash fixed-size Blob slices incrementally in a worker when available, share the same pure loop with the fallback, and verify equivalence with WebCrypto.

## Consequences

Memory stays bounded by chunk size, worker startup does not change the digest, and test or older environments without Worker still have a safe path.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/hash.test.ts:1`, `src/lib/hash.test.ts:2`

```text
// Hash equivalence — the incremental chunked loop (hash.ts, driven by the worker
// in production) must produce exactly the WebCrypto one-shot digest it replaced.
```

### `src/lib/hash.ts:1`, `src/lib/hash.ts:2`, `src/lib/hash.ts:3`, `src/lib/hash.ts:4`, `src/lib/hash.ts:5`

```text
// Incremental SHA-256 over a Blob in fixed-size slices — memory stays O(chunkSize)
// regardless of file size (the previous one-shot crypto.subtle.digest needed the
// whole file buffered, which crashed on multi-GB weights). Shared by the hashing
// Web Worker (hash.worker.ts) and the no-Worker fallback in upload.ts; pure and
// directly testable.
```

### `src/lib/hash.worker.ts:1`, `src/lib/hash.worker.ts:2`, `src/lib/hash.worker.ts:3`, `src/lib/hash.worker.ts:4`, `src/lib/hash.worker.ts:5`, `src/lib/hash.worker.ts:6`

```text
// Web Worker — streams a File through the incremental SHA-256 loop (hash.ts) in
// 64 MiB slices so hashing never blocks the UI thread nor buffers the file whole.
// Structured clone passes the File by reference (zero copy). Protocol:
//   in : { file: File }
//   out: { type: 'progress', pct }* then { type: 'done', hex } or { type: 'error', message }
// Instantiated via `new Worker(new URL('./hash.worker.ts', import.meta.url), { type: 'module' })`.
```
