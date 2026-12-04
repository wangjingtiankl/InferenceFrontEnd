---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0509-metered-usage-wire-values-are-settled-money-plus-customer-owned-counts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: dcc6b141423b76315232c237f8c8d5ba4767a19cc5ca1691cbdb97ecb7dab58a
---

# Frontend ADR-0509: Metered usage wire values are settled money plus customer-owned counts

## Context

Metering retains rollups/card time while tenant endpoints publish one aggregate.

## Decision

Usage contains value, period, aggregation, source and rollupLag, not records. Tenant unit is CNY, count is requests/jobs or null, and card-seconds stay internal. Inference uses settled lines; mock training prices elapsed card time at card rate.

## Consequences

Billing/observability share one shape without leaking machine quantities.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/meters.ts:23`, `mock/handlers/mlops/meters.ts:24`, `mock/handlers/mlops/meters.ts:26`, `mock/handlers/mlops/meters.ts:27`, `mock/handlers/mlops/meters.ts:28`, `mock/handlers/mlops/meters.ts:29`, `mock/handlers/mlops/meters.ts:30`, `mock/handlers/mlops/meters.ts:44`, `mock/handlers/mlops/meters.ts:45`, `mock/handlers/mlops/meters.ts:46`, `mock/handlers/mlops/meters.ts:67`, `mock/handlers/mlops/meters.ts:68`

```text
// Real wire shape (metering.queryUsage): {usage: {value, periodStart, periodEnd,
// aggregation, source, rollupLag}} — one aggregate object, no record list.
// ADR-0060: the card-seconds are the platform's internal cost ledger — the
// customer-facing faces publish MONEY plus the customer's own count. `unit`
// is therefore always 'cny' on a tenant face, and `count` carries the
// customer's own units (requests / jobs; null when the product is not
// counted).
// What the org was CHARGED for inference in the window (CNY) — the mock's
// settled money, the same figure the platform reads from its settlement
// ledger.
// What the org was CHARGED for training in the window (CNY) — the mock prices
// each job's elapsed card time at the card's own rate.
```
