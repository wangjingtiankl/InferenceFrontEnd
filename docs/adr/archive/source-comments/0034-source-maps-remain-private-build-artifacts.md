---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0034-source-maps-remain-private-build-artifacts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a080173fc7af2b978b80f7ee2a5480ce76e6aeacc5c854db34bb5400e0cb8c6d
---

# Frontend ADR-0034: Source maps remain private build artifacts

## Context

Production emits source maps for debugging but should not publish source details.

## Decision

Keep maps in the image while returning 404 for public map requests.

## Consequences

Debugging can use image artifacts without expanding the public surface; map routing changes must preserve 404.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `nginx.conf:23`, `nginx.conf:24`

```text
# Source maps are generated at build (vite sourcemap:true) and stay in the image
# for debugging, but are never served publicly.
```
