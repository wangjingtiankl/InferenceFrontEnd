---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0084-landing-theme-override-beats-all-cascade-sources.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 62335482558c0ad64b797c0f731d1e7ab34d88d2f909cecf933bf6e437179b55
---

# Frontend ADR-0084: Landing theme override beats all cascade sources

## Context

Landing has a distinct dark background but must beat root, .dark and no-JS media-query sources.

## Decision

Scope the landing override strongly enough for all three while leaving console values unchanged.

## Consequences

New selectors/import order can break it; console tokens remain independently owned.

See [archived source comments](archive/source-comments/0084-landing-theme-override-beats-all-cascade-sources.md).
