---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0237-org-gate-fallback-stays-local-to-avoid-an-import-cycle.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b817ce023acd2078542b8eb0de26cc39fb80016bc7846a0f9d954e73a0c94b34
---

# Frontend ADR-0237: Org gate fallback stays local to avoid an import cycle

## Context

The gate needs App-like loading visuals without importing App into components.

## Decision

Keep fallback markup local to OrgRouteGate.

## Consequences

The component boundary remains acyclic while preserving visual consistency.

See [archived source comments](archive/source-comments/0237-org-gate-fallback-stays-local-to-avoid-an-import-cycle.md).
