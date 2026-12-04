---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0106-bounded-memory-content-hashing.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 91bfec2404c32572fa7a04a60b9f5b32732deccbc4e218e284cac9c8ca920be3
---

# Frontend ADR-0106: Bounded-memory content hashing

## Context

Upload hashing must work for multi-gigabyte model weights without blocking the UI or buffering the whole file.

## Decision

Hash fixed-size Blob slices incrementally in a worker when available, share the same pure loop with the fallback, and verify equivalence with WebCrypto.

## Consequences

Memory stays bounded by chunk size, worker startup does not change the digest, and test or older environments without Worker still have a safe path.

See [archived source comments](archive/source-comments/0106-bounded-memory-content-hashing.md).
