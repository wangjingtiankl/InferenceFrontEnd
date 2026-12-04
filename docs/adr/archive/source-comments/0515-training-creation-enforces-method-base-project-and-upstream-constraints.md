---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0515-training-creation-enforces-method-base-project-and-upstream-constraints.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 436f3fde3f28734ca7f0c1302d79931acdd97d06301d6b69fe68693ea86e1556
---

# Frontend ADR-0515: Training creation enforces method, base, project, and upstream constraints

## Context

Submission accepts a job declaration, not machine selection.

## Decision

Only lora/qlora; base <=16e9 params with detection, parameterCount in billions; project gate is 404/409. Unstaged hub bases train directly without pin; only backend reports unreachable upstream. Body card fields are ignored.

## Consequences

Unsupported jobs are refused and hub training follows the no-pin production flow.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/training.ts:142`, `mock/handlers/mlops/training.ts:143`, `mock/handlers/mlops/training.ts:152`, `mock/handlers/mlops/training.ts:153`, `mock/handlers/mlops/training.ts:154`, `mock/handlers/mlops/training.ts:160`, `mock/handlers/mlops/training.ts:167`, `mock/handlers/mlops/training.ts:168`, `mock/handlers/mlops/training.ts:169`, `mock/handlers/mlops/training.ts:170`, `mock/handlers/mlops/training.ts:180`

```text
// ADR-0045 scope: the server accepts lora|qlora only — the other enum
// values are a refusal, not a job.
// ADR-0071 scope: the base is ≤16e9 parameters AND carries a detection
// result (the platform sizes from it). `parameterCount` is in BILLIONS
// here, like the platform's own row.
// gh #199 — optional client-project attribution (404 foreign / 409 archived).
// gh #198: an unstaged hub base trains directly (the node pulls the
// weights from the live upstream at launch), so there is no pin-to-storage
// precondition here — only a genuinely dead upstream link is refused, and
// that lives on the real backend (`training-lifecycle.UPSTREAM_MODEL_UNREACHABLE`).
// The machine is the platform's — a card in the body is ignored.
```
