---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0454: Training failures are classified from raw backend fields

## Context

useJobActions inspects wire failures before display components receive them.

## Decision

Classify using raw error code and metadata only; never infer categories from localized or rendered strings.

## Consequences

Error taxonomy remains stable across languages and UI copy changes.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/training/useJobActions.ts:39`, `src/pages/training/useJobActions.ts:40`, `src/pages/training/useJobActions.ts:41`, `src/pages/training/useJobActions.ts:42`, `src/pages/training/useJobActions.ts:47`, `src/pages/training/useJobActions.ts:48`, `src/pages/training/useJobActions.ts:49`

```text
// One surface's failure → the fields its hint UI renders. Hint classification
// is the error taxonomy's (src/lib/error-taxonomy.ts) — exact/prefix on the raw
// error's `code` only; the display string is translated and (for resume) carries
// the OOM suffix, so rendered text must never drive classification.
// An unstaged hub base whose upstream repo is dead is refused at submit with
// `training-lifecycle.UPSTREAM_MODEL_UNREACHABLE` (gh #198) — the hint keys on
// the wire code's leaf (namespace-agnostic matcher), pointing at re-import.
```
