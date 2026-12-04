---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0508-evaluation-mode-scorer-errors-export-and-project-attribution-are-explicit-contracts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2d2a31e680d265dfa29d2815c0c2c385dca644c59af1991c53be944bf13d999f
---

# Frontend ADR-0508: Evaluation mode, scorer errors, export, and project attribution are explicit contracts

## Context

Creation supports single/paired modes, scorer validation and markdown export.

## Decision

Single has no base or winner; paired is default and requires a different base over the same examples. Registered bad scorer fields are invalid argument; unregistered types are unsupported scorer. Export refuses non-completed with 409; project attribution is 404/409.

## Consequences

Forms/exports do not invent comparisons and failures map to backend categories.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/eval.ts:94`, `mock/handlers/mlops/eval.ts:95`, `mock/handlers/mlops/eval.ts:120`, `mock/handlers/mlops/eval.ts:121`, `mock/handlers/mlops/eval.ts:130`, `mock/handlers/mlops/eval.ts:131`, `mock/handlers/mlops/eval.ts:180`, `mock/handlers/mlops/eval.ts:240`, `mock/handlers/mlops/eval.ts:241`, `mock/handlers/mlops/eval.ts:254`

```text
// 'invalid' = a registered type with bad fields (backend: Zod → INVALID_ARGUMENT);
// null = unregistered type (backend: UNSUPPORTED_SCORER).
// ── Eval (§6.3/§7.6) — 'paired' scores candidate vs base over the same capped
//    example set; 'single' scores one version on its own (ADR-0050 decision 1) ──
// ADR-0050 decision 1: mode picks the product. 'single' must arrive with NO
// baseVersionId, 'paired' (the default) with one that differs from the candidate.
// gh #199 — optional client-project attribution (404 foreign / 409 archived).
// GET /eval/runs/:runId/export → text/markdown attachment (issue 14 item 4).
// Refuses non-completed runs with 409 like the real backend.
// A 'single' run has no winner — its export states the rate it scored.
```
