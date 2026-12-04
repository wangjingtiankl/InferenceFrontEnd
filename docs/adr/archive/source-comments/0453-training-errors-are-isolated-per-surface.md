---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0453-training-errors-are-isolated-per-surface.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b6963883373343313fd24f21e622eb450702011f3643fd40724b13f2212cf425
---

# Frontend ADR-0453: Training errors are isolated per surface

## Context

useJobActions exposes create, resume, stop, and retry failures; tests distinguish form errors from action failures.

## Decision

Keep each failure in its own slot. Form validation/state errors and job-action errors must not clear or overwrite one another.

## Consequences

A failed secondary action leaves the primary form error visible, and users can fix each issue independently.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/training/useJobActions.test.tsx:4`, `src/pages/training/useJobActions.test.tsx:5`, `src/pages/training/useJobActions.test.tsx:6`, `src/pages/training/useJobActions.test.tsx:125`, `src/pages/training/useJobActions.test.tsx:126`

```text
// id (the detail-page call shape), failures scoped per surface (submit* for
// the form, err for the job actions) and set/cleared only by their own
// surface's actions, resume failures rendering the wire VERDICT the taxonomy
// Review round 1: cancelling another job must not wipe the open form's
// submission error and recovery hint — only a successful submit retry may.
```

### `src/pages/training/useJobActions.ts:5`, `src/pages/training/useJobActions.ts:6`, `src/pages/training/useJobActions.ts:7`, `src/pages/training/useJobActions.ts:8`, `src/pages/training/useJobActions.ts:9`, `src/pages/training/useJobActions.ts:10`, `src/pages/training/useJobActions.ts:32`, `src/pages/training/useJobActions.ts:33`, `src/pages/training/useJobActions.ts:34`, `src/pages/training/useJobActions.ts:35`, `src/pages/training/useJobActions.ts:36`, `src/pages/training/useJobActions.ts:136`, `src/pages/training/useJobActions.ts:137`, `src/pages/training/useJobActions.ts:138`

```text
// list. Error contract the views depend on: failures are scoped per surface —
// submit failures surface as the submit* fields (the open form), cancel/resume
// failures as the err/hint fields (the job-action surface), each set and cleared only
// by its own surface's actions; resume failures render the wire VERDICT through
// the error taxonomy (no blanket OOM suffix), and quota/dead-hub-base hint
// classifiers (gh #198 retires pin-first).
// Action failure — the formatted display string the hint UI renders, plus the
// raw error kept for hint classification. One slot per surface:
// submission (the form) and job actions (cancel/resume). Scoped writes — an
// unrelated action can neither wipe nor replace the other surface's error and
// recovery hint (review round 1: cancellation hid a failed submission).
// Cancel/resume share the job-action surface — TrainingDetail renders one
// hint panel from these top-level fields and a later job-action success
// clears the stale error there. The form reads the submit* fields instead.
```
