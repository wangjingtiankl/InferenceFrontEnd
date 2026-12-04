---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0168-eval-scorer-configuration-is-discriminated.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8c4629c816889e29f677ae8b5fede28bbf3eb19cb3bf65c5584035da49780a11
---

# Frontend ADR-0168: Eval scorer configuration is discriminated

## Context

EvalScorerConfig refines the generated flat all-optional scorer shape.

## Decision

Narrow string versus judge scorers, attach normalization knobs to string scorers, and attach judgeVersionId plus rubric to judge scorers.

## Consequences

EvalDetail can safely branch on scorer type and send the correct judge inputs.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:188`, `src/types/api.ts:189`, `src/types/api.ts:190`, `src/types/api.ts:191`, `src/types/api.ts:192`

```text
// Eval run (frontend-contract.md §6.3/§7.6 — src/modules/eval/service.ts is the Zod source)
// Hand-written on purpose: refines the generated flat EvalScorerConfig (all judge
// fields optional) into the discriminated union the UI narrows on — string scorers
// carry the normalization knobs; judge adds judgeVersionId + rubric (the knobs ride
// along for shape parity on the wire but the judge ignores them).
```
