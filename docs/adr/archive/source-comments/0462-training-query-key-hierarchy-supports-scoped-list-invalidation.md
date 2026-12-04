---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0462-training-query-key-hierarchy-supports-scoped-list-invalidation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ac05b700c6e5c779fae6b948d14cf37e301e575f8aedec84ae233821ccb82824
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
