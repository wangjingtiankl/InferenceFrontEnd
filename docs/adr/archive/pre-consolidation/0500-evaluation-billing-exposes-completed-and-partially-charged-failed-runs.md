---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0500-evaluation-billing-exposes-completed-and-partially-charged-failed-runs.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 409754442dd8dc414b6a4cb69d55b443b3e957c56c485d1c2d28f504e3616d76
---

# Frontend ADR-0500: Evaluation billing exposes completed and partially charged failed runs

## Context

Failed evaluations may already have charged completed legs.

## Decision

Completed runs have a charge id; failed runs expose paid amount with id null and partiallyCharged true. Rate, source cost and card are omitted.

## Consequences

The UI shows partial charges without inventing line items or leaking cost basis.

See [archived source comments](archive/source-comments/0500-evaluation-billing-exposes-completed-and-partially-charged-failed-runs.md).
