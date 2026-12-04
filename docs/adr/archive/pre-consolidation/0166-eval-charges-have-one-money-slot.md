---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0166-eval-charges-have-one-money-slot.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 687021019d2f6ec28bd3978c12cd4c54464c28507f1fbace5989059f1ca50813
---

# Frontend ADR-0166: Eval charges have one money slot

## Context

Eval charge, receipt, and total types describe tenant-visible settlement.

## Decision

Expose charged money and counts without rates, providers, or card-seconds; allow null id for a failed partially charged run and nullable leg charge for run-level pricing.

## Consequences

A run-level fee cannot be double-counted as leg fees, and failed but accrued charges remain visible.

See [archived source comments](archive/source-comments/0166-eval-charges-have-one-money-slot.md).
