---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0079-landing-reveal-cascade-ordering.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 619994e4f9d5beb36f9c871c2d81205889838f8c02f93712f09eb3f94d37d966
---

# Frontend ADR-0079: Landing reveal cascade ordering

## Context

Headers, sheen, grids and hero blocks share a timeline but need distinct delays; the sixth hero block previously entered with the first badge.

## Decision

Share observer state where appropriate, separate grid/header delays, explicitly delay child six, and use fallback ordering for later blocks.

## Consequences

New children must not enter out of order; duration/delay changes require checking the whole sequence.

See [archived source comments](archive/source-comments/0079-landing-reveal-cascade-ordering.md).
