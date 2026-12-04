---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0362-org-scoping-is-injected-by-query-hooks.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9a88692edf7d26f79438e66cc08f940d1a92220c24be1611d0bd186299449800
---

# Frontend ADR-0362: Org scoping is injected by query hooks

## Context

useOrgQuery and useOrgMutation already inject the active organization into resource fetchers.

## Decision

Do not accept or forward a page-owned orgId through the reserved hook.

## Consequences

The page cannot shadow the store’s active org or hand-write organization query state.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/useReservedPath.ts:27`, `src/pages/deployments/useReservedPath.ts:28`, `src/pages/deployments/useReservedPath.ts:29`

```text
// Org scoping is the store's, not this hook's: useOrgQuery/useOrgMutation
// inject the active org into their fetchers, so the hook takes no orgId —
// a passed-in one would only shadow the injection.
```
