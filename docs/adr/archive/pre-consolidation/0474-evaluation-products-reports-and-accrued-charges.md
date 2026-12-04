---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0474-evaluation-products-reports-and-accrued-charges.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9459af15dbb955c103e4bdcc951629bbac1297a649bb242861ba7f1dd66df0f9
---

# Frontend ADR-0474: Evaluation products reports and accrued charges

## Context

Evaluation has paired and single products, deterministic scoring, and leg-level accounting.

## Decision

Single mode runs one leg and reports a pass rate with a Wilson interval; paired mode requires a base and reports a comparison. Both legs use the same capped examples and backend-equivalent normalization. The run charge is the sum of legs that ran; failed runs retain already-accrued debits and do not invent charges for unrun legs.

## Consequences

Reports stay internally consistent, single and paired submissions cannot be confused, and partial failures remain financially visible.

See [archived source comments](archive/source-comments/0474-evaluation-products-reports-and-accrued-charges.md).
