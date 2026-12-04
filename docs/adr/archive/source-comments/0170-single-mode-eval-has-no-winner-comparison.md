---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0170-single-mode-eval-has-no-winner-comparison.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b3a1322ded71bc611b700e322b4b9dbf8e7960914342c8ba1520535b34c270d5
---

# Frontend ADR-0170: Single-mode eval has no winner comparison

## Context

Single-mode EvalRun and report fields encode the backend equivalence.

## Decision

Omit base and comparison for single mode and render pass-rate spread instead of a winner; keep the backend-enforced nullability.

## Consequences

The UI cannot imply a comparison that the run never performed.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:233`, `src/types/api.ts:234`, `src/types/api.ts:235`, `src/types/api.ts:236`, `src/types/api.ts:255`

```text
// ADR-0050 decision 1: a 'single' run scored one version, so `base` and
// `comparison` are absent from its report — the answer is a pass rate with its
// spread (`passRateStats`), not a winner. `comparison`/`passRateStats` arrive
// through the generated type already optional.
/** NULL exactly when mode is 'single' — the backend CHECK enforces the equivalence. */
```
