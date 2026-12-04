---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0500-evaluation-billing-exposes-completed-and-partially-charged-failed-runs.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 863c41cdcec31e96ffa2b9c1c447fb12a6a8658973943e0ca9fc1337977dd175
---

# Frontend ADR-0500: Evaluation billing exposes completed and partially charged failed runs

## Context

Failed evaluations may already have charged completed legs.

## Decision

Completed runs have a charge id; failed runs expose paid amount with id null and partiallyCharged true. Rate, source cost and card are omitted.

## Consequences

The UI shows partial charges without inventing line items or leaking cost basis.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/billing.ts:115`, `mock/handlers/mlops/billing.ts:116`, `mock/handlers/mlops/billing.ts:117`, `mock/handlers/mlops/billing.ts:118`, `mock/handlers/mlops/billing.ts:119`, `mock/handlers/mlops/billing.ts:133`, `mock/handlers/mlops/billing.ts:134`

```text
// GET /billing/eval/charges — one priced row per run that was charged
// (backlog 14-S3, #58/#61/#62). A COMPLETED run carries its line item; a
// FAILED run that had already drawn for some of its legs carries what it
// paid, with `id` NULL and `partiallyCharged` true. Totals only — no rate,
// no source cost, no card (#58).
// A completed run has a line item of its own; a failed run's
// charge is a ledger accrual and has none (#62).
```
