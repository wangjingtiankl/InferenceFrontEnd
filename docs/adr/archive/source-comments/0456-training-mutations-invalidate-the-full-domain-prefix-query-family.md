---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0456-training-mutations-invalidate-the-full-domain-prefix-query-family.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1d4d06c91e01ee93ba60f69449c0053bf20738c7928c0fc7a629f0d19a41c160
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
