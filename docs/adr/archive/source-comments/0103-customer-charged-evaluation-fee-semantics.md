---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0103-customer-charged-evaluation-fee-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: cf5cb19c28d866d23c283377d0a7701e9ada0686786991ba23fde0287f3a17aa
---

# Frontend ADR-0103: Customer charged evaluation fee semantics

## Context

Evaluation UI and billing records need to distinguish the customer-charged amount from internal measured cost, quotes, and rates, including failed runs that already debited some legs.

## Decision

Use settled or accrued customer charges as the one fee amount and mark a failed run partially charged only when its charged amount is strictly greater than zero.

## Consequences

Zero-debit failures are not labeled as charged, partially charged failures remain visible, and internal cost or quote data never reaches the tenant-facing fee slot.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/evalCharge.test.ts:1`, `src/lib/evalCharge.test.ts:3`, `src/lib/evalCharge.test.ts:4`, `src/lib/evalCharge.test.ts:5`, `src/lib/evalCharge.test.ts:6`, `src/lib/evalCharge.test.ts:7`, `src/lib/evalCharge.test.ts:8`, `src/lib/evalCharge.test.ts:9`

```text
// isPartiallyChargedEvalRun — the eval fee slot's ONE marker (#61; 2026-11-15
// here would turn red nowhere). The marker's meaning: a run that FAILED after
// some of its legs had already drawn was partly charged and the money left
// the wallet — that is the run the billing ledger carries with id:null +
// partiallyCharged:true (GET /billing/eval/charges), and it is the badge both
// eval pages light from this predicate. The boundary pinned hardest below:
// the predicate is `>` not `>=` — a failed run charged exactly 0 has NO
// debit, and lighting "partially charged" on it would be a lie about money.
```

### `src/lib/evalCharge.ts:1`, `src/lib/evalCharge.ts:3`, `src/lib/evalCharge.ts:4`, `src/lib/evalCharge.ts:5`, `src/lib/evalCharge.ts:6`, `src/lib/evalCharge.ts:8`, `src/lib/evalCharge.ts:9`, `src/lib/evalCharge.ts:10`, `src/lib/evalCharge.ts:13`

```text
// The eval fee slot — ONE amount, ONE wording (#61).
// An eval run's price is what the customer was actually charged: a completed
// run's frozen settlement, a failed run's accrued leg debits. It is never the
// measured cost, never the locked quote, and never a per-unit rate — those are
// the platform's own record (#58).
// This leaf owns the ONE predicate the console needs to tell a finished run's
// price from a failure's remainder: a run that failed AFTER some of its legs
// had already drawn was partly charged, and the money left the wallet.
/**
 * True when the run failed after some of its legs had already been charged.
 *
 * A failed run with no debit is simply a failure — there is nothing to mark.
 * The marker exists so a customer can tell "this run cost its price" from
 * "this run cost what it had already spent".
 */
```
