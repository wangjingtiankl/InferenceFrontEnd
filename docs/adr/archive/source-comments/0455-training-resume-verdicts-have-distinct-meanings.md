---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0455-training-resume-verdicts-have-distinct-meanings.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9aaee13fbfb367236f3594f6829e69552d66392594b60c4e373f3d83c57edbc0
---

# Frontend ADR-0455: Training resume verdicts have distinct meanings

## Context

useJobActions maps resume failures to quota, checkpoint, budget, and memory outcomes; tests enumerate the contract.

## Decision

Map NON_RECOVERABLE_FAILURE to OOM, RESUME_LIMIT_EXCEEDED to spent resume budget, CHECKPOINT_NOT_FOUND to no saved checkpoint, and QUOTA_EXCEEDED to the concurrency ceiling rather than OOM.

## Consequences

Users receive the correct recovery action and quota failures are not misdiagnosed as memory failures.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/training/useJobActions.test.tsx:7`, `src/pages/training/useJobActions.test.tsx:8`, `src/pages/training/useJobActions.test.tsx:9`, `src/pages/training/useJobActions.test.tsx:10`, `src/pages/training/useJobActions.test.tsx:21`, `src/pages/training/useJobActions.test.tsx:22`, `src/pages/training/useJobActions.test.tsx:23`, `src/pages/training/useJobActions.test.tsx:24`, `src/pages/training/useJobActions.test.tsx:143`, `src/pages/training/useJobActions.test.tsx:144`, `src/pages/training/useJobActions.test.tsx:145`, `src/pages/training/useJobActions.test.tsx:148`, `src/pages/training/useJobActions.test.tsx:149`, `src/pages/training/useJobActions.test.tsx:180`, `src/pages/training/useJobActions.test.tsx:181`, `src/pages/training/useJobActions.test.tsx:247`, `src/pages/training/useJobActions.test.tsx:248`

```text
// maps (the OOM wording only for NON_RECOVERABLE_FAILURE — never a blanket
// suffix), and
// quota/base-not-staged classifiers reading raw error code/message — never the
// rendered display string.
// Distinct marker per verdict copy key: the assertion proves WHICH key the
// taxonomy resolved, so the OOM statement can only ever come from the OOM
// verdict. The OOM marker is deliberately QUOTA-laden — the classifiers must
// read the raw error fields, so a display-string match would false-positive.
// No training copy row for this leaf → formatApiError's rendering. The old
// code pasted "not enough resources" onto it: a resource verdict the wire
// never sent (the link, not the card, is what failed).
// The rendered display carries the QUOTA-laden OOM marker for other
// verdicts — classification must ignore it and stay on the raw code/message.
// …and not the OOM copy — two different facts, two different remedies
// (start a new job vs. the budget is what it is).
// The concurrency ceiling is not an OOM: the quota panel (JobErrorHint)
// is where that fact is stated, and the classifier reads the raw code.
```

### `src/pages/training/useJobActions.ts:118`, `src/pages/training/useJobActions.ts:119`, `src/pages/training/useJobActions.ts:120`, `src/pages/training/useJobActions.ts:121`, `src/pages/training/useJobActions.ts:122`, `src/pages/training/useJobActions.ts:123`, `src/pages/training/useJobActions.ts:124`

```text
// The wire answers the attempt with a VERDICT, and the verdicts are
// different facts with different remedies (409 NON_RECOVERABLE_FAILURE
// = OOM, 409 RESUME_LIMIT_EXCEEDED = the published budget is spent,
// 404 CHECKPOINT_NOT_FOUND = nothing saved, 429 = the concurrency
// ceiling). The taxonomy names each; unmapped codes keep formatApiError's
// rendering. The old blanket "not enough resources" suffix on every
// ApiError asserted an OOM the wire never claimed (ADR-0076).
```
