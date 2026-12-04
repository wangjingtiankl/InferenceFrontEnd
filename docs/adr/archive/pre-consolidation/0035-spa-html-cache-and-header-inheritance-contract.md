---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0035-spa-html-cache-and-header-inheritance-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6ba869f48329d0295369821ea21c04cb4717a9a88bea55500e362c28c4163db1
---

# Frontend ADR-0035: SPA HTML cache and header inheritance contract

## Context

Page URLs overlap API targets, Vary does not cover Accept, and child add_header discards server-level headers.

## Decision

Serve HTML and fallback documents no-cache, keep hashed assets immutable, and repeat required headers in child locations that add headers.

## Consequences

Cached HTML can poison fetches or pin stale shells; child headers can silently drop inherited policy.

See [archived source comments](archive/source-comments/0035-spa-html-cache-and-header-inheritance-contract.md).
