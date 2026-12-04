---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0111-presigned-download-egress-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a5e8aaeca1cdc4b4145802f915c6809075428a9e737c7125b60c4f1e96c1085e
---

# Frontend ADR-0111: Presigned download egress contract

## Context

Presigned bucket URLs bypass normal API transport and the backend cannot supply a human-readable Content-Disposition filename.

## Decision

Fetch directly without cookies or envelope peeling, stream into a Blob, preserve originalPath through a download anchor, report progress and typed failures, and wait through Chromium's handoff before revoking the object URL.

## Consequences

Downloads keep human filenames, credentials never ride to the bucket, aborts remain aborts, CORS failures are explicit rather than hidden by direct-link fallback, and cleanup does not cancel Chromium downloads.

See [archived source comments](archive/source-comments/0111-presigned-download-egress-contract.md).
