---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0379-evaluation-judge-configuration-preserves-the-selected-scorer.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5af11ef4d87701c8e35807331b5c7cc83b7a7ffb22b52a185aaa0e29d9fe74d9
---

# Frontend ADR-0379: Evaluation judge configuration preserves the selected scorer

## Context

EvalCreatePanel renders the judge/scorer portion of the evaluation form.

## Decision

Keep the selected scorer contract intact when constructing and submitting judge configuration rather than replacing it with a display-only value.

## Consequences

Evaluation jobs run the scorer the user selected and server-side judgments match the form.

See [archived source comments](archive/source-comments/0379-evaluation-judge-configuration-preserves-the-selected-scorer.md).
