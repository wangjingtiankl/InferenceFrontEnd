---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0169-eval-leg-results-and-reports-expose-only-tenant-facts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 91d3231095203997573e796ab3b8fce845c874caa05054274d2984abf5b5316e
---

# Frontend ADR-0169: Eval leg results and reports expose only tenant facts

## Context

Eval leg and report types refine generated optionality and retain legacy optional truncation.

## Decision

Show score and charged money without card or internal timing facts, keep leg charge nullable for run-level pricing, and leave truncated optional for older reports.

## Consequences

Reports render safely while legacy rows and run-level pricing do not acquire invented per-leg costs or truncation state.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:209`, `src/types/api.ts:210`, `src/types/api.ts:211`, `src/types/api.ts:212`, `src/types/api.ts:214`, `src/types/api.ts:215`, `src/types/api.ts:216`, `src/types/api.ts:219`, `src/types/api.ts:220`, `src/types/api.ts:221`, `src/types/api.ts:222`

```text
// One leg's result as the tenant reads it: what it scored and what it was
// charged (#58). The card, the card-seconds and the leg's own bring-up timings
// are the platform's internal record — the leg's money is the only cost on the
// wire.
// The leg's own CHARGE is nullable on purpose (#61): a run that bought a
// resolution tier is charged once, at the run level, so its legs carry no fee
// of their own — a per-leg number beside it could disagree with what was paid.
// Hand-refined: the generated EvalReport inlines these all-optional — report
// rendering (EvalDetail) dereferences them unconditionally. `truncated` stays
// optional: reports stored before eval.maxOutputTokens, and executors that
// report no truncation, omit it.
```
