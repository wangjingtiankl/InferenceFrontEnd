---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0135-english-routes-require-the-english-document.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7481eec7b3da1401d0fc5e19dd264b93252b23bc5fd6dba251e8a6e5ad7baadb
---

# Frontend ADR-0135: English routes require the English document

## Context

The nginx English-entry assertions and the separate production Caddy guard.

## Decision

Serve /en/* from en/index.html and keep both HTML documents revalidating; guard the compose nginx and production Caddy configurations independently.

## Consequences

English readers receive English tab titles and share previews instead of the Chinese shell.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/edge-contract.test.ts:188`, `src/edge-contract.test.ts:189`, `src/edge-contract.test.ts:190`, `src/edge-contract.test.ts:191`, `src/edge-contract.test.ts:192`, `src/edge-contract.test.ts:193`, `src/edge-contract.test.ts:195`, `src/edge-contract.test.ts:196`, `src/edge-contract.test.ts:197`, `src/edge-contract.test.ts:198`, `src/edge-contract.test.ts:199`

```text
// The console ships TWO HTML inputs: index.html (zh, /) and en/index.html
// (en, /en/*). The SPA under /en/* IS the English page — the language is
// forced by the URL (src/lib/publicLocale.ts) and the English document
// carries the English <head> (og/hreflang copy). If the edge serves the zh
// document at /en/*, an English reader gets a Chinese tab title and a
// Chinese share preview — the drift gh #73 was, one layer down.
// The prod edge is NOT this nginx: prod bakes the console into the caddy
// image and serves it from the BACKEND repo's deploy/Caddyfile.prod
// (docs/deploy.md §3.2), which mirrors these locations. Both sides are
// guarded — this file for the compose path, the backend repo's
// test/caddy-proxy-table.test.ts for prod.
```
