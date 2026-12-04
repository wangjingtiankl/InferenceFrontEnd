---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0330-eval-charges-are-totals-only-and-partial-failures-remain-visible.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0e29f8d3227c499910293c2a151df6cee8b8d739de56da866f34bf4288d2ded7
---

# Frontend ADR-0330: Eval charges are totals-only and partial failures remain visible

## Context

Eval billing must not expose the machine, rate or source cost, but a failed run may already have charged for completed legs.

## Decision

Expose settled customer totals only and retain partially charged failed runs with id null and the amount actually paid.

## Consequences

The billing face cannot reconstruct machine economics, while customers can still see charges incurred by failed runs.

See [archived source comments](archive/source-comments/0330-eval-charges-are-totals-only-and-partial-failures-remain-visible.md).
