---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0236-org-navigation-marker-is-read-during-render-to-prevent-stale-param-reversion.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d42c42993447c07c507a8669482f8bf11de3dbc0dba0c67343c9ce0843f3c62c
---

# Frontend ADR-0236: Org navigation marker is read during render to prevent stale-param reversion

## Context

The gate must distinguish a new navigation from the effect that writes the reconciled param back.

## Decision

Keep navChanged as a ref read during render; a state mirror would retrigger the effect and could restore a stale param.

## Consequences

Header switches, createOrg, deep links, and back/forward navigation converge without fighting.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/OrgRouteGate.tsx:38`, `src/components/OrgRouteGate.tsx:39`, `src/components/OrgRouteGate.tsx:40`, `src/components/OrgRouteGate.tsx:41`, `src/components/OrgRouteGate.tsx:42`

```text
// Read before the effect writes it back: true only for a navigation the
// effect has not processed yet (deep link, in-app link, back/forward).
// The marker has to be readable during render — the gate's state depends on
// it — and a state mirror would re-run the effect whenever the marker
// changes, which is exactly the stale-param revert this guard prevents.
```
