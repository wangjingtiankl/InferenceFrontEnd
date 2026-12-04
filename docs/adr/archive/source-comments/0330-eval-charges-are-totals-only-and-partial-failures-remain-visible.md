---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0330-eval-charges-are-totals-only-and-partial-failures-remain-visible.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a66adc7975ed43285027c34b18f3910d3c537510f36868ef0ce1ef4c8599572b
---

# Frontend ADR-0330: Eval charges are totals-only and partial failures remain visible

## Context

Eval billing must not expose the machine, rate or source cost, but a failed run may already have charged for completed legs.

## Decision

Expose settled customer totals only and retain partially charged failed runs with id null and the amount actually paid.

## Consequences

The billing face cannot reconstruct machine economics, while customers can still see charges incurred by failed runs.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/EvalChargesCard.tsx:19`, `src/pages/billing/EvalChargesCard.tsx:20`, `src/pages/billing/EvalChargesCard.tsx:21`, `src/pages/billing/EvalChargesCard.tsx:22`, `src/pages/billing/EvalChargesCard.tsx:23`

```text
// Per-run eval charges (GET /billing/eval/charges) — each settled run's priced
// line item. Totals only: the wire never carries a rate, a source cost or the
// card the run used (#58). A run that FAILED after some of its legs had drawn
// has no line item — its row carries `id: null` and the amount it did pay,
// marked as partly charged (#62).
```
