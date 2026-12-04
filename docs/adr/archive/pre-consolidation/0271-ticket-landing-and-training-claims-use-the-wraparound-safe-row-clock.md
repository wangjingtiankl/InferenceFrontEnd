---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0271-ticket-landing-and-training-claims-use-the-wraparound-safe-row-clock.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 95badfe57aa07fedcbf2628a94c57c7eef34ef5c911b7459ab8a072f58891066
---

# Frontend ADR-0271: Ticket landing and training claims use the wraparound-safe row clock

## Context

Landing and claim events can occur on the far side of the seam.

## Decision

Calculate arrival wipes and claimed cells from rowSince rather than raw depT.

## Consequences

Numbers land and are claimed continuously across wraparound.

See [archived source comments](archive/source-comments/0271-ticket-landing-and-training-claims-use-the-wraparound-safe-row-clock.md).
