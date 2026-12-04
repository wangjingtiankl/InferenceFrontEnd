---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0122-upload-orchestration-and-write-once-deduplication.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6ef46b3401d888baf75f22314f98ce6a9a85f9d8115b5d3560da95d394143b04
---

# Frontend ADR-0122: Upload orchestration and write-once deduplication

## Context

Large content-addressed uploads use presigned single or multipart PUTs with short-lived URLs, retries, resume state, and write-once object semantics.

## Decision

Hash incrementally before network use, enforce size and abort gates, echo signed headers verbatim, retry only network/5xx failures, sign parts in small batches, treat server list-parts as resume authority, and resolve dedup or race 409s by completing against the existing verified object.

## Consequences

Uploads remain abortable and memory-bounded, expired signatures are refreshed lazily, 4xx refusals are not retried blindly, racing uploaders do not double-register or double-meter, and cancelled multipart work is torn down.

See [archived source comments](archive/source-comments/0122-upload-orchestration-and-write-once-deduplication.md).
