---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0134-hashed-assets-alone-are-immutable.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e0a967706a2683690027ef75b0d5ffefb1e8ef431e16bf177cae5f5466934edf
---

# Frontend ADR-0134: Hashed assets alone are immutable

## Context

The nginx cache-contract assertions in src/edge-contract.test.ts.

## Decision

Serve the HTML shell and SPA fallback with no-cache and reserve immutable caching for hashed /assets/ files, with missing assets failing closed.

## Consequences

Unhashed root files revalidate across deploys while content-hashed assets can be cached indefinitely.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/edge-contract.test.ts:181`, `src/edge-contract.test.ts:182`

```text
// favicon/fonts/media/theme-init.js live at root → location / (no-cache).
// immutable anywhere else would pin unhashed files across redeploys.
```
