---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0519-artifact-single-shot-and-multipart-uploads-preserve-backend-wire-behavior.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 565ab4df5799c2a62d04f9e4ed046c5d59a46f2edc438ab28a1bf700b4bd7028
---

# Frontend ADR-0519: Artifact single-shot and multipart uploads preserve backend wire behavior

## Context

The frontend uploads content-addressed blobs to mock middleware, optionally multipart.

## Decision

Init takes bare sha and returns blobs/{sha}; stored blobs are write-once. Mock signs no overwrite:deny, so single-shot requiredHeaders is empty; multipart condition is at complete and omitted at init. URLs are same-origin because fake AWS URLs are unreachable. Multipart exercises the UI without S3 part validation.

## Consequences

Uploads work locally and echo headers while narrower storage validation stays explicit.

See [archived source comments](archive/source-comments/0519-artifact-single-shot-and-multipart-uploads-preserve-backend-wire-behavior.md).
