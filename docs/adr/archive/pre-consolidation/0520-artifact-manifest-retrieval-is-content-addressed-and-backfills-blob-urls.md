---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0520-artifact-manifest-retrieval-is-content-addressed-and-backfills-blob-urls.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d4422a1e7a9634e6ad33d541fdd0739c86447cbfed7ec4b5ee54e5fa8054d040
---

# Frontend ADR-0520: Artifact manifest retrieval is content-addressed and backfills blob URLs

## Context

Manifest download derives refs from the caller manifest; mock blobs are populated by PUT.

## Decision

fakeManifest and GET share one source. Listing backfills each referenced sha so returned URLs do not 404. Mock URLs are same-origin; production uses presigned cross-origin links.

## Consequences

Retrieval is consistent even for manifest refs without separate PUT.

See [archived source comments](archive/source-comments/0520-artifact-manifest-retrieval-is-content-addressed-and-backfills-blob-urls.md).
