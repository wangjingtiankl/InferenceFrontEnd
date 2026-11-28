---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0462: Training query-key hierarchy supports scoped list invalidation

## Context

useJobsList constructs query keys for organization and filters.

## Decision

Keep organization scope as the stable prefix and append filter identity so domain-level invalidation can cover every filtered list.

## Consequences

Cache entries remain tenant-isolated while broad training mutations can refresh all relevant views.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/training/useJobsList.ts:18`, `src/pages/training/useJobsList.ts:19`

```text
// Filtered list: the state element nests under the 'jobs' leaf, so the
// trainingKeys.jobs/all prefixes cover every filter variant.
```
