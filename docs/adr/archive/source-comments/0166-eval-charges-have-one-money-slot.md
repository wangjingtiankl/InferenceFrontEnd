---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0166-eval-charges-have-one-money-slot.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ffba230fc725d8318f11569eee8785293889f3e3329eb706e512f90632079a3c
---

# Frontend ADR-0166: Eval charges have one money slot

## Context

Eval charge, receipt, and total types describe tenant-visible settlement.

## Decision

Expose charged money and counts without rates, providers, or card-seconds; allow null id for a failed partially charged run and nullable leg charge for run-level pricing.

## Consequences

A run-level fee cannot be double-counted as leg fees, and failed but accrued charges remain visible.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:152`, `src/types/api.ts:153`, `src/types/api.ts:154`, `src/types/api.ts:155`, `src/types/api.ts:156`, `src/types/api.ts:174`, `src/types/api.ts:175`, `src/types/api.ts:178`, `src/types/api.ts:179`

```text
// GET /billing/eval/charges — one priced line item per settled eval run
// (backlog 14-S3). Totals only on the wire — never a per-unit rate, source
// cost, or provider identity. `id` is NULL for a run that FAILED after some of
// its legs had already drawn: what it paid is a ledger accrual, not a line
// item (#62).
// One leg that was charged, and what it cost (#62). The money left the wallet,
// so the receipt names which legs paid for it.
// The org's eval totals over the window — the money and the counts, never the
// card-seconds behind them (#58).
```
