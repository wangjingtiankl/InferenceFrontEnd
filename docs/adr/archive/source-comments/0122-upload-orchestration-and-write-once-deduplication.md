---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0122-upload-orchestration-and-write-once-deduplication.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d3b1f29e4645bf453346b4e64ff24196956b9cdf6769a6c9985207309c24cb4a
---

# Frontend ADR-0122: Upload orchestration and write-once deduplication

## Context

Large content-addressed uploads use presigned single or multipart PUTs with short-lived URLs, retries, resume state, and write-once object semantics.

## Decision

Hash incrementally before network use, enforce size and abort gates, echo signed headers verbatim, retry only network/5xx failures, sign parts in small batches, treat server list-parts as resume authority, and resolve dedup or race 409s by completing against the existing verified object.

## Consequences

Uploads remain abortable and memory-bounded, expired signatures are refreshed lazily, 4xx refusals are not retried blindly, racing uploaders do not double-register or double-meter, and cancelled multipart work is torn down.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/upload.test.ts:1`, `src/lib/upload.test.ts:2`, `src/lib/upload.test.ts:3`, `src/lib/upload.test.ts:4`, `src/lib/upload.test.ts:88`, `src/lib/upload.test.ts:89`, `src/lib/upload.test.ts:95`

```text
// uploadBlob — FILE_TOO_LARGE gate, single-PUT retry classification, abort, and
// the multipart happy path. fetch is stubbed for control-plane calls (apiFetch);
// XMLHttpRequest is faked for the presigned PUT legs. jsdom has no Worker, so
// hashing exercises the hash.ts fallback loop.
// First init signs a fresh URL; the re-init after the deny-trip
// answers the dedup shape (another uploader won the race).
// store refuses the overwrite
```

### `src/lib/upload.ts:1`, `src/lib/upload.ts:2`, `src/lib/upload.ts:3`, `src/lib/upload.ts:4`, `src/lib/upload.ts:5`, `src/lib/upload.ts:6`, `src/lib/upload.ts:7`, `src/lib/upload.ts:8`, `src/lib/upload.ts:9`, `src/lib/upload.ts:10`, `src/lib/upload.ts:11`, `src/lib/upload.ts:45`, `src/lib/upload.ts:46`, `src/lib/upload.ts:54`, `src/lib/upload.ts:56`, `src/lib/upload.ts:90`, `src/lib/upload.ts:91`, `src/lib/upload.ts:159`, `src/lib/upload.ts:160`, `src/lib/upload.ts:161`, `src/lib/upload.ts:168`, `src/lib/upload.ts:169`, `src/lib/upload.ts:203`, `src/lib/upload.ts:204`, `src/lib/upload.ts:220`, `src/lib/upload.ts:221`, `src/lib/upload.ts:222`, `src/lib/upload.ts:223`, `src/lib/upload.ts:262`, `src/lib/upload.ts:285`, `src/lib/upload.ts:286`, `src/lib/upload.ts:304`, `src/lib/upload.ts:305`, `src/lib/upload.ts:319`, `src/lib/upload.ts:320`, `src/lib/upload.ts:338`, `src/lib/upload.ts:339`, `src/lib/upload.ts:384`, `src/lib/upload.ts:385`, `src/lib/upload.ts:386`, `src/lib/upload.ts:387`, `src/lib/upload.ts:395`

```text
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
// Resume entry persisted under localStorage `togence:mpu:{sha256}` — lets an
// interrupted multipart upload skip parts the server already holds.
// total attempts ≤ 3
// presigned part URLs expire — sign in batches as we go
// Worker path keeps hashing off the UI thread; the pure loop (hash.ts) is the
// fallback where Worker is unavailable (e.g. test environments).
// The init response's requiredHeaders are bound into the URL's signature
// (write-once overwrite:deny) — they must be echoed verbatim or the
// store rejects the PUT with a signature mismatch.
// Retries only network errors (no status) and 5xx — a 4xx is a definitive refusal,
// never retried. AbortError always propagates immediately.
// Dedup: the blob is already in the store — the backend refuses to sign
// a PUT for a live key (write-once), so skip the PUT and just complete.
// The PUT is deny-conditional (write-once): a key that raced into
// existence fails at the store with a 4xx. Re-init — exists:true means
// the other uploader won; complete against the stored object. A fresh
// URL for a still-absent key failing again is a real failure.
// ignore quota — resume is best-effort
// Resume: a stored entry means a previous attempt got past init. list-parts is
// the authority — 404 means the server-side upload expired → discard, re-init.
// Dedup — same write-once gate as single-shot: skip the whole
// multipart flow and complete against the stored object.
// Uploading phase = bytes done / file.size; resumed parts count up front,
// in-flight parts stream through `loaded` (reset on retry/failure).
// Fan out part PUTs over a small worker pool; first failure drains the
// pool and propagates (in-flight XHRs still resolve/reject on their own).
// The assemble is overwrite:deny (write-once): 409 means another
// upload of this sha completed first — the stored object already
// passed its hash verification. Register + meter via the single-shot
// complete against the existing object.
// User-cancelled: tear down the server-side upload and drop resume state.
```
