---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0036-spa-fallback-preserves-real-root-assets.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 56170685c12e9fa965605e78c6b8d28e77d104c696446d206c39a16c0c8ef221
---

# Frontend ADR-0036: SPA fallback preserves real root assets

## Context

The fallback must not turn existing root files into HTML documents.

## Decision

Serve real root assets directly with no-cache and use exact index locations only for fallback documents.

## Consequences

New public assets must stay outside the fallback; ordering changes can hide files or serve wrong content types.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `nginx.conf:78`, `nginx.conf:79`, `nginx.conf:80`

```text
# SPA fallback (real files at root — favicon/fonts/media/theme-init.js/
# openapi.yaml — get no-cache; the /index.html fallback itself is served
# by the exact-match location above).
```
