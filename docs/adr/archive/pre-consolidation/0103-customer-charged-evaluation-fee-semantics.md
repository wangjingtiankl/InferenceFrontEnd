---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0103-customer-charged-evaluation-fee-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a2be70517e9166ae9f3b2bbee34fb912ae1367f185783cbe59d819994a900e65
---

# Frontend ADR-0103: Customer charged evaluation fee semantics

## Context

Evaluation UI and billing records need to distinguish the customer-charged amount from internal measured cost, quotes, and rates, including failed runs that already debited some legs.

## Decision

Use settled or accrued customer charges as the one fee amount and mark a failed run partially charged only when its charged amount is strictly greater than zero.

## Consequences

Zero-debit failures are not labeled as charged, partially charged failures remain visible, and internal cost or quote data never reaches the tenant-facing fee slot.

See [archived source comments](archive/source-comments/0103-customer-charged-evaluation-fee-semantics.md).
