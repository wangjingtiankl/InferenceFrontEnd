---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0510: Observability preserves the full usage envelope and names no training machine

## Context

Observability has usage and advancedAccess siblings after peeling.

## Decision

It returns per-domain aggregates plus advancedAccess.granted and no records. Domains publish CNY and customer count; card-seconds stay internal and training progress names no card.

## Consequences

Consumers read both keys and progress without machine details.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/observability.ts:11`, `mock/handlers/mlops/observability.ts:12`, `mock/handlers/mlops/observability.ts:13`, `mock/handlers/mlops/observability.ts:22`, `mock/handlers/mlops/observability.ts:23`, `mock/handlers/mlops/observability.ts:78`

```text
// Real wire shape: {usage: {inference, training, storage: UsageBreakdown},
// advancedAccess: {granted}} — per-domain aggregate + feature gate, no record
// list. The envelope peel keeps both keys; observability reads them verbatim.
// ADR-0060: every domain is MONEY (CNY) plus the customer's own
// count. The card-seconds stay on the meters.
// ADR-0052 §the training face: the progress read names no card.
```
