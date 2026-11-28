---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0331: Collapsed billing detail stays mounted so its queries run

## Context

Eval detail and inference reconciliation are low-frequency surfaces that should not dominate the initial billing view.

## Decision

Collapse these surfaces by default without unmounting their query-owning content.

## Consequences

The compact summary remains useful while data loading and reconciliation continue unchanged.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/EvalChargesCard.tsx:62`

```text
/* Per-run detail lines — collapsed by default like the inference
            lines card; mounted, so the query still runs. */
```

### `src/pages/billing/InferenceLinesCard.tsx:122`

```text
/* Reconcile surface — low task frequency, so the whole card sits
            behind a summary row, collapsed by default. Still mounted: the
            queries run unchanged. */
```
