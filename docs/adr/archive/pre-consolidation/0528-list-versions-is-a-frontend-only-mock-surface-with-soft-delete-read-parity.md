---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0528-list-versions-is-a-frontend-only-mock-surface-with-soft-delete-read-parity.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7f460c6292e5ae4fd3636c4af73af7befc7a41cf0d0ad406774e755bd1e456fd
---

# Frontend ADR-0528: List-versions is a frontend-only mock surface with soft-delete read parity

## Context

Console calls list-versions though backend has no route.

## Decision

Mock fills the gap. Listing follows getModel and includes versions of deleted models; POST uses orgModel so writes cannot resurrect the parent.

## Consequences

Detail works in mock without an illegal write path.

See [archived source comments](archive/source-comments/0528-list-versions-is-a-frontend-only-mock-surface-with-soft-delete-read-parity.md).
