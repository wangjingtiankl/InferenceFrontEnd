---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0234-org-route-tests-clean-up-every-mounted-root.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2621a66c6cf6f435f4bccaaf3fdea98b1d2c91edab3124a6c141bf6d748c445f
---

# Frontend ADR-0234: Org route tests clean up every mounted root

## Context

Roots left mounted between specs stay subscribed to the org store and reconcile against their own routers.

## Decision

Track each mount and unmount it after every test.

## Consequences

Store updates cannot be consumed by stale routers from earlier specs.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/OrgRouteGate.test.tsx:32`, `src/components/OrgRouteGate.test.tsx:33`, `src/components/OrgRouteGate.test.tsx:34`

```text
// Mounted roots stay subscribed to the org store — leftover instances from
// earlier specs would keep reconciling against their own routers and fight the
// store. Track and unmount every mount between tests.
```
