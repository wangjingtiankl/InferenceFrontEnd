---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0034-source-maps-remain-private-build-artifacts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: de1054202c533373a7f30e109b980bbdee3af03eaccea1e007c4e5dade2bdd3f
---

# Frontend ADR-0034: Source maps remain private build artifacts

## Context

Production emits source maps for debugging but should not publish source details.

## Decision

Keep maps in the image while returning 404 for public map requests.

## Consequences

Debugging can use image artifacts without expanding the public surface; map routing changes must preserve 404.

See [archived source comments](archive/source-comments/0034-source-maps-remain-private-build-artifacts.md).
