---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0331-collapsed-billing-detail-stays-mounted-so-its-queries-run.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9bc0490ff48184a3f8857f543aed9f7df5b63c9c1f295ec910dd68c773fd8205
---

# Frontend ADR-0331: Collapsed billing detail stays mounted so its queries run

## Context

Eval detail and inference reconciliation are low-frequency surfaces that should not dominate the initial billing view.

## Decision

Collapse these surfaces by default without unmounting their query-owning content.

## Consequences

The compact summary remains useful while data loading and reconciliation continue unchanged.

See [archived source comments](archive/source-comments/0331-collapsed-billing-detail-stays-mounted-so-its-queries-run.md).
