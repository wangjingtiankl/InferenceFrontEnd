---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0430-retrieval-dialog-fetch-and-download-lifetimes-are-bounded.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bddfbb2f2902392db666ef5f3c909685fdfd9a9d456f02eed297aad730933922
---

# Frontend ADR-0430: Retrieval dialog fetch and download lifetimes are bounded

## Context

RetrievalDialog mounts on demand, supports single-file and download-all actions, and closes after use.

## Decision

Mount and fetch only while open, unmount on close, abort in-flight large downloads on unmount, and stop download-all at the first failure.

## Consequences

Repeated opens do not accumulate requests, closing cancels unnecessary work, and partial download-all failures are explicit.

See [archived source comments](archive/source-comments/0430-retrieval-dialog-fetch-and-download-lifetimes-are-bounded.md).
