---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0234-org-route-tests-clean-up-every-mounted-root.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 96c2efed3b85643f898953da28efa1c401c25046268bfe6898d5a9f346f42a17
---

# Frontend ADR-0234: Org route tests clean up every mounted root

## Context

Roots left mounted between specs stay subscribed to the org store and reconcile against their own routers.

## Decision

Track each mount and unmount it after every test.

## Consequences

Store updates cannot be consumed by stale routers from earlier specs.

See [archived source comments](archive/source-comments/0234-org-route-tests-clean-up-every-mounted-root.md).
