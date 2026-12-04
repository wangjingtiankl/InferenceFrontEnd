---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0362-org-scoping-is-injected-by-query-hooks.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 960cc79fb6544e9f59875b2637f6085358650156eead0e51eb57e98ac3373a28
---

# Frontend ADR-0362: Org scoping is injected by query hooks

## Context

useOrgQuery and useOrgMutation already inject the active organization into resource fetchers.

## Decision

Do not accept or forward a page-owned orgId through the reserved hook.

## Consequences

The page cannot shadow the store’s active org or hand-write organization query state.

See [archived source comments](archive/source-comments/0362-org-scoping-is-injected-by-query-hooks.md).
