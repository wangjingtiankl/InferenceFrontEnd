---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0452-training-form-and-mutation-state-have-separate-owners.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e15b5c0ac947ff70ceaada05bf5ce76987b3811e2e8aeb572e2958eb209071a0
---

# Frontend ADR-0452: Training form and mutation state have separate owners

## Context

JobForm manages wizard/UI state while useJobActions owns server mutations.

## Decision

Keep form state updates and mutation call-shape construction separate; do not let mutation helpers implicitly reset the wizard.

## Consequences

Retries and server responses cannot erase valid user selections.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/training/JobForm.tsx:107`, `src/pages/training/JobForm.tsx:108`

```text
// submit — the form values ride the mutate call as the payload; the actions
// module never holds form state.
```

### `src/pages/training/useJobActions.test.tsx:2`, `src/pages/training/useJobActions.test.tsx:3`

```text
// Asserts the error contract the form and detail views depend on: submit takes
// the form values as its mutate payload while cancel/resume take just the job
```

### `src/pages/training/useJobActions.ts:2`, `src/pages/training/useJobActions.ts:3`, `src/pages/training/useJobActions.ts:4`

```text
// Actions take only what they need: submit receives the create-job form values
// as its mutate payload (form state stays in useJobForm/JobForm), cancel and
// resume take the job id — so the detail page drives the same mutations as the
```
