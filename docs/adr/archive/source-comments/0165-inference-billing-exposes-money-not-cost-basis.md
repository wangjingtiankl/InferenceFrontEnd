---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0165-inference-billing-exposes-money-not-cost-basis.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e8fe7bb76174332bfa10f3edfce37b9c5398804a54657e82043a242f6569cd80
---

# Frontend ADR-0165: Inference billing exposes money, not cost basis

## Context

Inference billing lines refine optional generated fields and omit provider, source-cost, rate, and card facts.

## Decision

Require the tenant reconciliation fields, keep costCny nullable for covered units, and expose only settled money and grant provenance.

## Consequences

Tenant billing cannot reveal or reconstruct platform economics and card configuration.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:134`, `src/types/api.ts:135`, `src/types/api.ts:136`, `src/types/api.ts:137`, `src/types/api.ts:138`, `src/types/api.ts:139`, `src/types/api.ts:140`, `src/types/api.ts:141`, `src/types/api.ts:142`, `src/types/api.ts:145`

```text
// GET /billing/inference/lines — per-request / per-occupancy-cycle billing
// detail (issue 11 item 2, ADR-0027). Tenant-facing reconcile surface: no
// providerId / source-cost / per-second-rate fields cross the wire, and the
// CARD does not either (ADR-0052 §billing face — no card type, no card count).
// Hand-refined: the spec's inline response marks every field optional.
// ADR-0060: the wire carries the MONEY only — the metered card-seconds are
// the platform's internal cost ledger and never cross it — and `costCny` is
// null for a unit the tenant was never charged for (a purchased window
// covers it).
/** Grant legs this charge retired, labelled by source programme
   *  (ADR-0037 decision 6). Empty when the charge drew no grant. */
```
