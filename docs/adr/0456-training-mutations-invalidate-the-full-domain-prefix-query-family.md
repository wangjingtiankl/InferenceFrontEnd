---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0456: Training mutations invalidate the full domain-prefix query family

## Context

useJobActions refreshes list, dashboard, detail, and observability data after successful mutations.

## Decision

Invalidate training-domain query prefixes broadly enough to cover filtered lists, dashboard summaries, detail, and observability, not only the currently visible list.

## Consequences

Successful actions cannot leave stale derived views elsewhere in the application.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/training/useJobActions.ts:80`, `src/pages/training/useJobActions.ts:81`

```text
// Domain prefix: covers every filtered-jobs variant plus Dashboard's
// copy, the detail key and Observability's recent list.
```
