---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0507-evaluation-tenant-views-expose-scores-and-charges-while-hiding-machine-and-cost-basis.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 09fa657fb373a3183770bf3e9913777fdcd36f6a8e2c5b4e2c3937d6ab22d843
---

# Frontend ADR-0507: Evaluation tenant views expose scores and charges while hiding machine and cost basis

## Context

Runs share a capped example set and expose tenant summaries, not runner records.

## Decision

The cap mirrors eval.maxExamples. Legs/reports expose scores, counts and charged money but no card, card-seconds, formation, rate or source cost. Report is returned on GET; production stores reportUri. The mock sells no tiers, so every run is leg-billed and has one fee slot.

## Consequences

The UI renders score/charge facts without machine economics or treating rows as report stores.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/eval.ts:1`, `mock/handlers/mlops/eval.ts:2`, `mock/handlers/mlops/eval.ts:9`, `mock/handlers/mlops/eval.ts:12`, `mock/handlers/mlops/eval.ts:13`, `mock/handlers/mlops/eval.ts:27`, `mock/handlers/mlops/eval.ts:28`, `mock/handlers/mlops/eval.ts:29`, `mock/handlers/mlops/eval.ts:30`, `mock/handlers/mlops/eval.ts:55`, `mock/handlers/mlops/eval.ts:56`, `mock/handlers/mlops/eval.ts:57`, `mock/handlers/mlops/eval.ts:65`, `mock/handlers/mlops/eval.ts:66`, `mock/handlers/mlops/eval.ts:269`, `mock/handlers/mlops/eval.ts:270`, `mock/handlers/mlops/eval.ts:271`

```text
// Eval runs (§6.3/§7.6) — create/list/get/export over the same capped example
// set; wire helpers + scorer parsing. Split from handlers/mlops.ts (#37).
// Eval cap — backend eval.maxExamples default (frontend-contract.md §7.6)
// The tenant's view of one leg: what it scored and what it was charged (#58).
// The card, the card-seconds and the formation stay in the mock's own record.
// Wire shape mirrors src/modules/eval/service/tenant-view.ts EvalRun (the
// report lives on the GET response, not the run row — the real backend stores
// it behind reportUri). The run is a PROMISE and a PRICE: the card it ran on
// is the platform's business and does not travel (#58).
// The legs a run was charged for, and what each cost (#62). A run whose price
// was locked for the whole run (a tier) has none — the mock sells no tiers,
// so every run here is leg-billed.
// The tenant's view of a stored report: what was scored and what the legs
// cost (#58). The card the legs ran on does not travel.
// The run's ONE fee slot — what was actually charged (#61). Never the
// card, the card-seconds or the price's basis (#58). The same line the
// real backend writes, dash when nothing has been charged yet.
```
