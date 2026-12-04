---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0474-evaluation-products-reports-and-accrued-charges.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: dafcd3a6b8827fb7162a156a67f31ab0394013ac6458bdac4e63a0daab5dc67d
---

# Frontend ADR-0474: Evaluation products reports and accrued charges

## Context

Evaluation has paired and single products, deterministic scoring, and leg-level accounting.

## Decision

Single mode runs one leg and reports a pass rate with a Wilson interval; paired mode requires a base and reports a comparison. Both legs use the same capped examples and backend-equivalent normalization. The run charge is the sum of legs that ran; failed runs retain already-accrued debits and do not invent charges for unrun legs.

## Consequences

Reports stay internally consistent, single and paired submissions cannot be confused, and partial failures remain financially visible.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-billing.test.ts:212`, `mock/contract-billing.test.ts:213`, `mock/contract-billing.test.ts:220`, `mock/contract-billing.test.ts:221`, `mock/contract-billing.test.ts:222`, `mock/contract-billing.test.ts:235`

```text
// the run is the unit of sale: the charge is the total of the legs that RAN —
// a 'single' run (ADR-0050 decision 1) settles one leg, not two
// a FAILED run that had already drawn has no line item — only the debit it
// made, marked as a partial charge so a customer can tell it from a
// finished run's price (#62)
// a failure that burned nothing leaves no money behind — the face stays silent
```

### `mock/eval.test.ts:29`, `mock/eval.test.ts:79`, `mock/eval.test.ts:80`

```text
// non-jsonl dataset is rejected (contract §7.6 — eval datasets are jsonl only)
// ADR-0050 decision 1: 'single' is a different product — one leg runs, the answer
// is a pass rate with its spread, and half-paired submissions are refused.
```

### `mock/machines.ts:152`, `mock/machines.ts:153`, `mock/machines.ts:177`, `mock/machines.ts:178`, `mock/machines.ts:195`, `mock/machines.ts:196`, `mock/machines.ts:224`, `mock/machines.ts:225`, `mock/machines.ts:234`, `mock/machines.ts:246`, `mock/machines.ts:288`, `mock/machines.ts:289`, `mock/machines.ts:328`

```text
// Both legs run over the SAME capped example set so the summaries are directly
// comparable (mirror of src/modules/eval/service.ts semantics, deterministic).
// Same normalization/score rule as the backend scorer so the report's
// actual/expected/score triple stays self-consistent (contract §7.6).
// Mock grader: PASS when the output carries the expected answer —
// detail mirrors the real judge's `judge verdict: PASS|FAIL` contract.
// The mock has no tiered runs, so a leg's charge IS its measured cost —
// one number, frozen when the leg drew (#61).
/** Wilson score interval (z=1.96) — the same estimator the backend's
 *  eval/service/statistics applies to a single-version pass rate. */
/** Deterministic report for a completed run — 'paired' scores both legs and
 *  states a winner; 'single' scores one leg and states a rate with its spread
 *  (ADR-0050 decision 1). */
// Paired runs carry a baseVersionId by construction — the POST handler enforces
// the same equivalence the backend's column CHECK does.
// The run's ONE fee slot (#61): the sum of what its legs were charged.
```

### `mock/rows.ts:284`, `mock/rows.ts:306`, `mock/rows.ts:327`, `mock/rows.ts:337`, `mock/rows.ts:342`

```text
/** The leg's OWN charge — what the wallet actually drew (#61). */
/** ADR-0050 decision 1: 'single' scored one version — no base leg, no comparison. */
/** NULL exactly when mode is 'single' — mirrors the backend column's CHECK. */
/** The ONE fee slot: what the run was charged (#61). NULL until charged. */
/** Mock stores the report inline (real backend: object storage behind reportUri). */
```

### `mock/seed/eval.ts:35`, `mock/seed/eval.ts:76`, `mock/seed/eval.ts:77`, `mock/seed/eval.ts:78`, `mock/seed/eval.ts:79`, `mock/seed/eval.ts:106`, `mock/seed/eval.ts:107`

```text
// The run's ONE fee slot (#61): what it was actually charged.
// A run that FAILED after its candidate leg had already been charged (#62):
// the money left the wallet, so the console states what it paid, names the
// leg it paid for, and marks the row as partly charged. The base leg never
// ran, so it carries no charge.
// A 'single'-mode run (ADR-0050 decision 1): one version, one leg, no baseline —
// its report answers with a pass rate and a Wilson interval instead of a winner.
```
