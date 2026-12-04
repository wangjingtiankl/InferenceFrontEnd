---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0269-ticket-fan-spacing-and-orientation-follow-measured-geometry.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a206588d758974e2adf5c053e0ed8c21f0759b8e185d3992793e484002eb16f1
---

# Frontend ADR-0269: Ticket fan spacing and orientation follow measured geometry

## Context

Three tickets separate from the package along the reflow path.

## Decision

Space the fan by ticket height, share the middle ticket tangent, and normalize rotation to keep ticket faces upright.

## Consequences

Tickets do not overlap through their width or appear upside down.

See [archived source comments](archive/source-comments/0269-ticket-fan-spacing-and-orientation-follow-measured-geometry.md).
