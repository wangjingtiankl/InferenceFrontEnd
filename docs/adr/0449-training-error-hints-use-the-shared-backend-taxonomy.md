---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0449: Training error hints use the shared backend taxonomy

## Context

JobErrorHint maps training failures to user guidance.

## Decision

Derive hints from the shared raw training error codes rather than parsing translated messages.

## Consequences

Guidance remains correct across locales and server wording changes.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/training/JobErrorHint.tsx:1`, `src/pages/training/JobErrorHint.tsx:2`

```text
// Failure-hint block shared by the create form and the job detail page — one
// markup so the quota/dead-hub-base guidance can't drift between callers.
```
