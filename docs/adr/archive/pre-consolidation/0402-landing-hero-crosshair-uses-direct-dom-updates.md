---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0402-landing-hero-crosshair-uses-direct-dom-updates.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2f741ee245f7a58e3faa9028d8286ab238d263ec39e535c4b3a52620ab335810
---

# Frontend ADR-0402: Landing hero crosshair uses direct DOM updates

## Context

hero.tsx tracks pointer movement to position a decorative crosshair.

## Decision

Update the decorative element through a ref during pointer events rather than React state, and remove listeners on cleanup.

## Consequences

Pointer movement does not cause component rerenders or retain stale listeners.

See [archived source comments](archive/source-comments/0402-landing-hero-crosshair-uses-direct-dom-updates.md).
