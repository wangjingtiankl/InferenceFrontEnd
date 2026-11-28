---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0460: Training memoized empty collections use stable module identities

## Context

useJobForm and useJobsList default missing collections to empty arrays.

## Decision

Create module-level empty arrays for memoized defaults instead of allocating [] on each render.

## Consequences

Dependent memoization does not invalidate solely because a missing collection produced a fresh array.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/training/useJobForm.ts:10`

```text
/** The empty lists are CONSTANTS, not a fresh `[]` per render — an inline literal
 *  gives the array a new identity every render and defeats the `useMemo`s that
 *  depend on it (the lint flags exactly that). */
```

### `src/pages/training/useJobsList.ts:9`

```text
/** The empty list is a CONSTANT, not a fresh `[]` per render — an inline literal
 *  gives the array a new identity every render and defeats the probe-counts
 *  memo inside useStateCountProbes (the lint flags exactly that). */
```
