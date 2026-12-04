---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0486-announcements-are-platform-level-and-operator-mutations-are-roster-gated.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8ca7b466de395ac8cb437bbd3c70424325ab0816509e6cb133d0e15dc5845715
---

# Frontend ADR-0486: Announcements are platform-level and operator mutations are roster-gated

## Context

The public board is platform-level; admin mutations use the operator roster.

## Decision

Anonymous readers list live items, pinned first then newest, capped at 20. Admin calls return 401 when anonymous and 403 admin-guard.NOT_OPERATOR for non-operators.

## Consequences

Landing pages work pre-auth and direct calls preserve backend authorization.

See [archived source comments](archive/source-comments/0486-announcements-are-platform-level-and-operator-mutations-are-roster-gated.md).
