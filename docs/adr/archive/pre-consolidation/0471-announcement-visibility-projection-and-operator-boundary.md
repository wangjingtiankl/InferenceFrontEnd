---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0471-announcement-visibility-projection-and-operator-boundary.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9314451705a114b5112a1c5a80e64eb10dcc237033c8c15992fd679f15550702
---

# Frontend ADR-0471: Announcement visibility projection and operator boundary

## Context

The public announcement board and operator CRUD surface have different visibility rules.

## Decision

Public reads expose only live rows, pinned first, and omit operator internals. Scheduled rows stay hidden until their window. Admin reads and writes preserve the full projection and roster boundary.

## Consequences

Visitors cannot see scheduled or administrative data, while operators can exercise the complete lifecycle.

See [archived source comments](archive/source-comments/0471-announcement-visibility-projection-and-operator-boundary.md).
