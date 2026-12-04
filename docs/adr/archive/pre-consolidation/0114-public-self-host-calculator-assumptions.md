---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0114-public-self-host-calculator-assumptions.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: aba9f8b026104225c2a54c3c9bc28dec64509c98b3893b625f96ee74506d81f9
---

# Frontend ADR-0114: Public self-host calculator assumptions

## Context

The public calculator compares a platform-published workload price with the reader's own monthly self-host spend.

## Decision

Accept one reader-supplied monthly cost, keep six auditable cost lines with derived idle cost excluded from cash totals, use fixed monthly comparison regardless of selected tier, and emit a ratio only when self-host cash meets or exceeds the published monthly price.

## Consequences

The calculator performs no capacity inference or machine lookup, missing and invalid inputs show no total rather than zero or NaN, and every displayed multiple can be recomputed from disclosed assumptions.

See [archived source comments](archive/source-comments/0114-public-self-host-calculator-assumptions.md).
