---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0233-org-guard-owns-shared-spacing-and-distinct-blocked-states.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8a0161b31bce74171d49c86b85808162f40adf5396ec7288e984a76b62a101d4
---

# Frontend ADR-0233: Org guard owns shared spacing and distinct blocked states

## Context

Many pages render the same no-org guard but supply only copy.

## Decision

Keep predicates, states, action, and placeholder inset in the guard. Distinguish empty-cache fetch error, loading, and missing active org; a stale-but-usable org list is not blocked.

## Consequences

Pages cannot drift in spacing or behavior, and transient cache state does not incorrectly lock the console.

See [archived source comments](archive/source-comments/0233-org-guard-owns-shared-spacing-and-distinct-blocked-states.md).
