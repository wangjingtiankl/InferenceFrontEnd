---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0187-billing-exposes-money-and-consistent-snapshots.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fd1e40313fd47d7c5c7f0896928c33a28e333f73f94b956c626958d70d99d92e
---

# Frontend ADR-0187: Billing exposes money and consistent snapshots

## Context

The billing resource covers storage usage, inference lines, eval charges, training estimates, and wallet top-up.

## Decision

Read settled money rather than card-seconds, tolerate the documented estimate wrapper, keep balance ownership in contracts, replay cursor plus snapshotTime for inference pages, price only the training job, and enforce server-owned top-up bounds.

## Consequences

Tenant billing cannot expose machine economics or mix pages from different snapshots, and the wallet has one funding path.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/billing.ts:5`, `src/lib/resources/billing.ts:6`, `src/lib/resources/billing.ts:7`, `src/lib/resources/billing.ts:8`, `src/lib/resources/billing.ts:9`, `src/lib/resources/billing.ts:10`, `src/lib/resources/billing.ts:11`, `src/lib/resources/billing.ts:12`, `src/lib/resources/billing.ts:13`, `src/lib/resources/billing.ts:17`, `src/lib/resources/billing.ts:18`, `src/lib/resources/billing.ts:19`, `src/lib/resources/billing.ts:20`, `src/lib/resources/billing.ts:65`, `src/lib/resources/billing.ts:66`, `src/lib/resources/billing.ts:67`, `src/lib/resources/billing.ts:68`, `src/lib/resources/billing.ts:69`, `src/lib/resources/billing.ts:70`, `src/lib/resources/billing.ts:91`, `src/lib/resources/billing.ts:92`, `src/lib/resources/billing.ts:112`

```text
//    value is the settled CNY charge. The {usage: …} object IS
//    BillingUsageResponse — no dig.
//    This is the ONLY usage aggregate the console reads. The inference and
//    training aggregates publish MONEY plus the customer's own count
//    (ADR-0060 — the metered card-seconds stay on the platform's meter and
//    never cross the customer face), and the console reads their lines
//    instead, from GET /billing/inference/lines.
//  - POST /billing/training/estimate → {estimate: TrainingCostEstimate} —
//    keyed wrapper, dug explicitly (bare estimate tolerated).
// The money-path checkout type is owned by the contract-settlement module —
// this one only projects it. GET /balances (the pooled balance the wallet
// face reads) is owned there too, entries ledger included; only the top-up
// checkout, a /billing route, lives here.
// GET /billing/inference/lines — per-billed-unit detail. The data payload is
// the whole page object {lines, nextCursor, linesAvailableFrom, snapshotTime}.
// Keyset walk: page 1 omits cursor+snapshotTime (server captures snapshotTime);
// later pages pass BOTH back so the walk keeps one consistent upper bound.
// The line names NO card (ADR-0052 §billing face): the card stays on the
// billing row as the metering basis, the tenant sees what was metered.
// ADR-0052 §the training face: the estimate body names the JOB only — the
// platform derives the machine and prices it.
/** POST /billing/topup → 201 {checkout: {sessionId, url, customerId}}. `url` is
 *  the Alipay cashier redirect — navigate with window.location.assign; the
 *  confirmed trade credits the org's pooled balance (GET /balances).
 *  Amount bounds enforced server-side (¥10..¥50,000). */
```
