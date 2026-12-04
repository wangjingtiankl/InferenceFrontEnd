---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0498-tenant-billing-projections-publish-money-and-customer-counts-not-machine-economics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c91cf4e9b012bf42132571d024b6c2d0864dcb2a62c87aa67e4886b9022bbd81
---

# Frontend ADR-0498: Tenant billing projections publish money and customer counts, not machine economics

## Context

Billing retains internal metering facts but tenant responses expose charge and own activity.

## Decision

Inference/training usage publish CNY plus request/job counts; lines omit orgId, card type/count and card-seconds. Training estimates accept LoRA/QLoRA, name the job, and return one price/confidence without card-hours, cost or margin.

## Consequences

Tenants cannot derive card count/rate and the UI has one price.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/billing.ts:14`, `mock/handlers/mlops/billing.ts:15`, `mock/handlers/mlops/billing.ts:71`, `mock/handlers/mlops/billing.ts:72`, `mock/handlers/mlops/billing.ts:73`, `mock/handlers/mlops/billing.ts:74`, `mock/handlers/mlops/billing.ts:75`, `mock/handlers/mlops/billing.ts:86`, `mock/handlers/mlops/billing.ts:87`, `mock/handlers/mlops/billing.ts:160`, `mock/handlers/mlops/billing.ts:161`, `mock/handlers/mlops/billing.ts:173`, `mock/handlers/mlops/billing.ts:174`, `mock/handlers/mlops/billing.ts:175`

```text
// GET /billing/inference/usage — the org's inference totals: MONEY plus
// its own request count (ADR-0060). The card-seconds stay on the meter.
// orgId is row-internal — the tenant line shape never carries it. So is
// the CARD (ADR-0052 §billing face): the row keeps it as the metering
// basis, the tenant wire names no card type and no card count. So is the
// metered card-seconds (ADR-0060): a published quantity let a tenant
// divide their way back to the card count and the band rate.
// GET /billing/training/usage — the org's training totals: MONEY plus
// its own job count (ADR-0060).
// ADR-0052 §the training face: the platform trains LoRA/QLoRA only, and
// the estimate body names the JOB — no card, no card count.
// Heuristic: 6 × params × tokens seconds on the chosen card, ~512
// tokens/row/epoch. The wire is ONE number plus its confidence — the
// card-hour basis, the cost and the margin are the platform's.
```
