---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0035-spa-html-cache-and-header-inheritance-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d2c69309d145b6afe1136fb3496ba384f5120cce6aa5a7eddc5cd53577dd8e35
---

# Frontend ADR-0035: SPA HTML cache and header inheritance contract

## Context

Page URLs overlap API targets, Vary does not cover Accept, and child add_header discards server-level headers.

## Decision

Serve HTML and fallback documents no-cache, keep hashed assets immutable, and repeat required headers in child locations that add headers.

## Consequences

Cached HTML can poison fetches or pin stale shells; child headers can silently drop inherited policy.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `nginx.conf:27`, `nginx.conf:28`, `nginx.conf:29`, `nginx.conf:30`, `nginx.conf:31`, `nginx.conf:32`, `nginx.conf:33`

```text
# Cache contract: index.html (and every SPA-fallback page served AS
# index.html) must revalidate every load — nav HTML shares URLs with
# apiFetch targets (/deployments, /models, ...) and a heuristically-cached
# copy would poison those fetches (Vary doesn't cover Accept), or pin a
# stale shell across redeploys. Hash-named vite assets are immutable.
# NOTE: any add_header inside a child location DISCARDS the server-level
# security headers — they are repeated inline below on purpose.
```
