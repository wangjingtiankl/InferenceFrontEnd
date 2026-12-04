---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0431-version-cards-preserve-domain-labels-across-responsive-layouts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5bee801a8c3964f54f98f4c432ed1f2e4237da9527b949e1d90a8ad313478cae
---

# Frontend ADR-0431: Version cards preserve domain labels across responsive layouts

## Context

VersionsCard renders base, adapter, hub, and retrieval rows in a responsive table-like layout.

## Decision

Keep version labels and row metadata explicit, allow horizontal containment on narrow screens, and preserve distinct hub and adapter states rather than hiding them behind a generic status.

## Consequences

Users can identify lineage and availability without relying on color or a wide desktop viewport.

See [archived source comments](archive/source-comments/0431-version-cards-preserve-domain-labels-across-responsive-layouts.md).
