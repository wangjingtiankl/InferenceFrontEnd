---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0227-mobile-navigation-is-manifest-derived-with-explicit-layering.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 43587b4977e19ba8d515026086319c73fc7da2bb3429307e16bafab587bbd3a3
---

# Frontend ADR-0227: Mobile navigation is manifest-derived with explicit layering

## Context

The bottom bar overflows on narrow screens and moves less important destinations into More.

## Decision

Derive overflow from nav.ts and test coverage. Preserve active indication above the scrim, anchor the edge fade to localized More, and keep theme/language controls reachable.

## Consequences

Every route remains reachable, the current location stays legible, and localization does not break layering.

See [archived source comments](archive/source-comments/0227-mobile-navigation-is-manifest-derived-with-explicit-layering.md).
