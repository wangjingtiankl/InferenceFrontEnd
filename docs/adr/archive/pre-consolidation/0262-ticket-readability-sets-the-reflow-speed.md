---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0262-ticket-readability-sets-the-reflow-speed.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 378d499d7966633ca93ecf74c1d025413f44f1a02dbdbd242b5023d2988d790c
---

# Frontend ADR-0262: Ticket readability sets the reflow speed

## Context

The deployment-to-training segment carries three tickets with very small text.

## Decision

Use a 62 units/second plateau rather than the old 128.6 so labels have time to be read.

## Consequences

Reflow remains legible at the cost of a deliberately slower segment.

See [archived source comments](archive/source-comments/0262-ticket-readability-sets-the-reflow-speed.md).
