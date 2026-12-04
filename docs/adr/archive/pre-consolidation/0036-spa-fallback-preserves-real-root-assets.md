---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0036-spa-fallback-preserves-real-root-assets.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bf4addd425ed368b883efb9c50ff0746b068214427c1729db8c1c077e8b91ea8
---

# Frontend ADR-0036: SPA fallback preserves real root assets

## Context

The fallback must not turn existing root files into HTML documents.

## Decision

Serve real root assets directly with no-cache and use exact index locations only for fallback documents.

## Consequences

New public assets must stay outside the fallback; ordering changes can hide files or serve wrong content types.

See [archived source comments](archive/source-comments/0036-spa-fallback-preserves-real-root-assets.md).
