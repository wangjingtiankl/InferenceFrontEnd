---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0499-inference-billing-lines-use-snapshot-bound-keyset-pagination.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 00bfaa982e0246c5099a5b60f1eb30d1af7cbaa0f50756ffadce229661b57199
---

# Frontend ADR-0499: Inference billing lines use snapshot-bound keyset pagination

## Context

Lines append while paging, so an unbounded walk can miss new rows.

## Decision

ULID line ids provide keyset order and snapshotTime bounds billed_at. linesAvailableFrom marks retained history; earlier windows are partial.

## Consequences

Mid-walk commits cannot hide and incomplete sums are labeled.

See [archived source comments](archive/source-comments/0499-inference-billing-lines-use-snapshot-bound-keyset-pagination.md).
