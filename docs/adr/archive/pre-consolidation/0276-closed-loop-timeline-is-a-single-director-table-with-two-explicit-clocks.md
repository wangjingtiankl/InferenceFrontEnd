---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0276-closed-loop-timeline-is-a-single-director-table-with-two-explicit-clocks.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2834fdb2afd5f10dec7325104dc09fa5d6f2114900e836b4180d1eca41093ae8
---

# Frontend ADR-0276: Closed-loop timeline is a single director table with two explicit clocks

## Context

Playback needs both arc-length position and deployment-relative event time.

## Decision

Keep rhythm in buildTimeline, define gn and depT separately, attach the post-deployment reveal to depT, and retain gn for geometry.

## Consequences

Timing changes have one owner and the seam is not a set of special cases.

See [archived source comments](archive/source-comments/0276-closed-loop-timeline-is-a-single-director-table-with-two-explicit-clocks.md).
