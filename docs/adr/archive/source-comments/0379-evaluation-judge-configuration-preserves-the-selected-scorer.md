---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0379-evaluation-judge-configuration-preserves-the-selected-scorer.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7728d47c1f04b59f5513df5f057cfea49b63f7d6619019d6076d2f446c40e96c
---

# Frontend ADR-0379: Evaluation judge configuration preserves the selected scorer

## Context

EvalCreatePanel renders the judge/scorer portion of the evaluation form.

## Decision

Keep the selected scorer contract intact when constructing and submitting judge configuration rather than replacing it with a display-only value.

## Consequences

Evaluation jobs run the scorer the user selected and server-side judgments match the form.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/eval/EvalCreatePanel.tsx:363`

```text
/* judge scorer — an org version grades each output PASS/FAIL (§7.6) */
```
