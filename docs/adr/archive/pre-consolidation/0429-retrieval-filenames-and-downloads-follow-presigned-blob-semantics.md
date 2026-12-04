---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0429-retrieval-filenames-and-downloads-follow-presigned-blob-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ec3c4a84d093cf6b27a36c07200640e0ada663318fd592c77b131bc3a7e58cdb
---

# Frontend ADR-0429: Retrieval filenames and downloads follow presigned Blob semantics

## Context

RetrievalDialog downloads model objects stored under content-addressed backend keys.

## Decision

Use originalPath as the visible filename and fetch a presigned URL as a Blob before download. Do not rely on a[download] for a cross-origin object URL or expose blobs/{sha256} as the user filename.

## Consequences

Browsers download the intended artifact name and the flow works with backend object storage.

See [archived source comments](archive/source-comments/0429-retrieval-filenames-and-downloads-follow-presigned-blob-semantics.md).
