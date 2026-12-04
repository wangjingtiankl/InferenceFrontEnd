---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0509-metered-usage-wire-values-are-settled-money-plus-customer-owned-counts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6ee5dc58acbf1a02a3f0f03a4509931b77168d2f57e4cf43626e0848a4743df4
---

# Frontend ADR-0509: Metered usage wire values are settled money plus customer-owned counts

## Context

Metering retains rollups/card time while tenant endpoints publish one aggregate.

## Decision

Usage contains value, period, aggregation, source and rollupLag, not records. Tenant unit is CNY, count is requests/jobs or null, and card-seconds stay internal. Inference uses settled lines; mock training prices elapsed card time at card rate.

## Consequences

Billing/observability share one shape without leaking machine quantities.

See [archived source comments](archive/source-comments/0509-metered-usage-wire-values-are-settled-money-plus-customer-owned-counts.md).
