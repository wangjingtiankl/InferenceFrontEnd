---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0370-dashboard-balance-and-paid-consumption-use-different-denominators.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 67ff730f176df1b4fd7dc356669d77576acd682ac53da922d60fbc38ab365fdf
---

# Frontend ADR-0370: Dashboard balance and paid consumption use different denominators

## Context

GlanceGrid derives consumption from credit ledger entries while the balance card reads the wallet balance endpoint.

## Decision

Exclude grant credits from the paid-credit denominator, subtract the current balance from paid credits, clamp at zero, and keep remaining balance visible before consumption. Do not equate grants or gross credits with paid spend.

## Consequences

Users see wallet balance and paid consumption separately, grants cannot inflate or distort paid-spend percentages, and negative wallet states do not produce negative usage.

See [archived source comments](archive/source-comments/0370-dashboard-balance-and-paid-consumption-use-different-denominators.md).
