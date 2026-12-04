---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0478-reserved-quote-promise-purchase-replay-and-renewal.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9b9b62ba38ba7d8455a212a6237e5da28f95251c23722b3cda1780e52802f100
---

# Frontend ADR-0478: Reserved quote promise purchase replay and renewal

## Context

Reserved endpoints sell a measured declaration and duration, not a machine.

## Decision

Quotes always return 200 with a sellable/refusal discriminant. The opaque tenant-bound single-use handle freezes the arrangement and is the idempotency key. Purchase starts provisioning immediately and replay returns the original deployment without a second debit. Refusal leaves no endpoint, ledger row, spent handle, or balance change. Renewal uses expectedReservedUntil as a CAS base. Query validation precedes org lookup, menus and quotes share feasible rungs, and the console renders platform refusal packets rather than composing them.

## Consequences

Preview equals bill, retries cannot double-charge, infeasible declarations are not offered, and legacy rows render no invented promise.

See [archived source comments](archive/source-comments/0478-reserved-quote-promise-purchase-replay-and-renewal.md).
