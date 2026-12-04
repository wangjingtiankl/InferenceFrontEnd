---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0473-tenant-facing-machine-data-confidentiality.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1e8574b8c143ef31abcf326bf3a31a206658167339eca306f39fe4e5cfc1a677
---

# Frontend ADR-0473: Tenant-facing machine-data confidentiality

## Context

Tenant deployment, training, eval, menu, refusal, and billing faces must not reveal platform machine selection or cost basis.

## Decision

Tenants declare work or a service promise; the platform chooses and prices the machine. Card identity, count, card-seconds, runtime details, and cost basis remain internal fulfillment or metering evidence. Tenant prices are quoted or charged amounts, not machine facts.

## Consequences

Tenant wires cannot be reverse-engineered into card configuration or rate bands, and the mock does not teach the console to depend on hidden fields.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-billing.test.ts:32`, `mock/contract-billing.test.ts:40`, `mock/contract-billing.test.ts:41`, `mock/contract-billing.test.ts:46`, `mock/contract-billing.test.ts:101`, `mock/contract-billing.test.ts:102`, `mock/contract-billing.test.ts:142`, `mock/contract-billing.test.ts:144`, `mock/contract-billing.test.ts:145`, `mock/contract-billing.test.ts:147`, `mock/contract-billing.test.ts:148`, `mock/contract-billing.test.ts:227`

```text
// The card-seconds never reach the tenant wire.
// The MONEY is real: the seeded jobs are priced at their card's own rate.
// A zero here means the rate lookup missed the catalog row.
// The card-seconds never reach the tenant wire.
// ADR-0060: every domain is MONEY plus the customer's own count — the
// card-seconds stay on the meters.
// tenant wire carries no orgId
// The CARD is machine (ADR-0052 §billing face): the row keeps it as the
// metering basis, the tenant line names no card type and no card count.
// ADR-0060: the metered card-seconds stay on the row too — publishing
// them let a tenant divide their way back to the card and the band rate.
// the machine never rides along: no card, no card-seconds, no cost basis
```

### `mock/contract-reserved.test.ts:410`, `mock/contract-reserved.test.ts:411`, `mock/contract-reserved.test.ts:412`, `mock/contract-reserved.test.ts:413`, `mock/contract-reserved.test.ts:455`, `mock/contract-reserved.test.ts:456`, `mock/contract-reserved.test.ts:495`, `mock/contract-reserved.test.ts:496`, `mock/contract-reserved.test.ts:520`, `mock/contract-reserved.test.ts:521`

```text
// ADR-0052 §billing face: the band is machine, so the published band table
// folds away together with the read face that fed it. A tenant's price is
// the quote for its own declaration. An unmounted route has no handler at
// all — the mock router refuses the call.
// The menu carries no price and no machine fact: the quote is where the
// price lives, and the machine stays invisible.
// The packet carries no price and no machine fact, exactly like the
// sellable menu.
// The BILLING price table is retired (ADR-0052 §billing face): the band is
// machine, so the published band table and its read face fold away.
```

### `mock/contract-training.test.ts:1`, `mock/contract-training.test.ts:2`, `mock/contract-training.test.ts:3`, `mock/contract-training.test.ts:4`, `mock/contract-training.test.ts:5`, `mock/contract-training.test.ts:7`, `mock/contract-training.test.ts:8`, `mock/contract-training.test.ts:9`, `mock/contract-training.test.ts:76`, `mock/contract-training.test.ts:77`

```text
// Contract test (ADR-0052 §the training face): the tenant declares the JOB,
// the platform declares the MACHINE. Every training response the console
// reads must survive the frontend's own envelope peel and then yield a wire
// that names NO card — not on submit, not on the list, not on the detail, not
// on the progress read, not on the estimate.
// The mock mirrors the fixed contract; it is not a second solver: the card it
// derives is its own simplification, and what this file pins is that the card
// NEVER REACHES THE TENANT.
// The platform's machine is the row's business — and it is NOT the card
// the body asked for.
```

### `mock/eval.test.ts:162`, `mock/eval.test.ts:166`, `mock/eval.test.ts:167`, `mock/eval.test.ts:168`, `mock/eval.test.ts:169`

```text
// run row on the wire has no report/stateChangedAt (mirrors backend EvalRun)
// The tenant's eval wire is a PROMISE and a PRICE — the card the run used is
// the platform's business and does not travel (#58). The fee slot is the
// amount actually paid (#61) and a failure's accrued leg debits are visible
// (#62).
```

### `mock/rows.ts:175`, `mock/rows.ts:364`, `mock/rows.ts:365`, `mock/rows.ts:366`, `mock/rows.ts:367`, `mock/rows.ts:368`

```text
/** The machine facts. ADR-0052 (#47) took them OFF THE WIRE: they stay in
   *  the row as fulfillment and billing evidence and are never published. */
// inference_billing_lines mirror — one row per billed unit (ADR-0027). The
// tenant wire carries no providerId/source-cost; ids are zero-padded
// sequential so `id > cursor` keyset walks mirror ULID mint order. The CARD
// (gpuType/gpuCount) stays on the row as the metering basis (ADR-0052 §billing
// face): the tenant line names no card type and no card count.
```
