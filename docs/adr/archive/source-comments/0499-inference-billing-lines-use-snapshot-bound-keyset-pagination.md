---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0499-inference-billing-lines-use-snapshot-bound-keyset-pagination.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bf7f9096b0ca48c7dacdfb8a390fc3b63a2a3152bbe5c7a5bb65b0680e7aae53
---

# Frontend ADR-0499: Inference billing lines use snapshot-bound keyset pagination

## Context

Lines append while paging, so an unbounded walk can miss new rows.

## Decision

ULID line ids provide keyset order and snapshotTime bounds billed_at. linesAvailableFrom marks retained history; earlier windows are partial.

## Consequences

Mid-walk commits cannot hide and incomplete sums are labeled.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/billing.ts:34`, `mock/handlers/mlops/billing.ts:35`, `mock/handlers/mlops/billing.ts:36`, `mock/handlers/mlops/billing.ts:37`, `mock/handlers/mlops/billing.ts:38`

```text
// GET /billing/inference/lines — per-billed-unit detail (issue 11 item 2).
// Keyset by line id (ULID mint order); ?snapshotTime= bounds the walk's
// billed_at upper edge so a mid-walk commit can't hide below the cursor.
// linesAvailableFrom = the table's deploy marker — a window starting before
// it is PARTIAL (no lines existed yet, the sum understates usage).
```
