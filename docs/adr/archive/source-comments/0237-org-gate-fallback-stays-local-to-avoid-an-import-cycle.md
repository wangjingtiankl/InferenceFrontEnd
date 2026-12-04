---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0237-org-gate-fallback-stays-local-to-avoid-an-import-cycle.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 303c436c6838f15cf6b173a0363ead98c664b6f15163248315e4d31893cbeed6
---

# Frontend ADR-0237: Org gate fallback stays local to avoid an import cycle

## Context

The gate needs App-like loading visuals without importing App into components.

## Decision

Keep fallback markup local to OrgRouteGate.

## Consequences

The component boundary remains acyclic while preserving visual consistency.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/OrgRouteGate.tsx:66`

```text
/**
 * Gates the console Outlet on org reconciliation — same visual language as
 * App.tsx RouteFallback (kept local to avoid an App ↔ components import cycle).
 */
```
