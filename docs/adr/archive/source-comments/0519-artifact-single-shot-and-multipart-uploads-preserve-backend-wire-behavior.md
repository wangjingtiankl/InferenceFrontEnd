---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0519-artifact-single-shot-and-multipart-uploads-preserve-backend-wire-behavior.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 03ae9b6e04e00536c6a47445bad697a477d2b9edd6a4cc11eef1263f339ce5bd
---

# Frontend ADR-0519: Artifact single-shot and multipart uploads preserve backend wire behavior

## Context

The frontend uploads content-addressed blobs to mock middleware, optionally multipart.

## Decision

Init takes bare sha and returns blobs/{sha}; stored blobs are write-once. Mock signs no overwrite:deny, so single-shot requiredHeaders is empty; multipart condition is at complete and omitted at init. URLs are same-origin because fake AWS URLs are unreachable. Multipart exercises the UI without S3 part validation.

## Consequences

Uploads work locally and echo headers while narrower storage validation stays explicit.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/artifacts.ts:17`, `mock/handlers/registry/artifacts.ts:18`, `mock/handlers/registry/artifacts.ts:24`, `mock/handlers/registry/artifacts.ts:25`, `mock/handlers/registry/artifacts.ts:26`, `mock/handlers/registry/artifacts.ts:27`, `mock/handlers/registry/artifacts.ts:28`, `mock/handlers/registry/artifacts.ts:33`, `mock/handlers/registry/artifacts.ts:34`, `mock/handlers/registry/artifacts.ts:56`, `mock/handlers/registry/artifacts.ts:57`, `mock/handlers/registry/artifacts.ts:58`, `mock/handlers/registry/artifacts.ts:59`, `mock/handlers/registry/artifacts.ts:76`, `mock/handlers/registry/artifacts.ts:77`, `mock/handlers/registry/artifacts.ts:78`

```text
// Wire contract: request carries {blobKey: <sha256hex>} (frontend sends the
// bare sha; backend returns the prefixed blobs/{sha256} as blobKey).
// Write-once dedup (backend audit A1): an already-stored blob gets no
// PUT — the frontend skips straight to complete. A new blob's PUT is
// signed overwrite:deny on the real backend; the mock signs no
// condition, so requiredHeaders is empty (the FE echoes it verbatim
// either way).
// uploadUrl is same-origin relative; the mock middleware accepts the PUT at
// /__mock/blob/:sha (the real dev S3 mock hands out an unreachable fake-AWS URL).
// ── Artifacts: multipart ── (frontend-contract.md §7.1 — part PUTs land in the
// middleware sink at /__mock/blob-part/:uploadId/:partNumber, which mints the etags
// list-parts/complete read back. The mock exercises the frontend path; it does not
// emulate S3 part validation.)
// Same write-once dedup as single-shot init (audit A1). No
// requiredHeaders here — the multipart condition hangs on complete,
// not init (the backend's multipart init doesn't return the field).
```
