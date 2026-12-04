---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0155-microtasks-and-macrotasks-are-flushed-separately.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 08671588860da07783742f69d83063cf82ea8088b872d41774b878257d752531
---

# Frontend ADR-0155: Microtasks and macrotasks are flushed separately

## Context

The shared flush and flushTask helpers wrap React act.

## Decision

Use repeated microtask rounds for query resolution and a macrotask round for TanStack work that commits after a later render or key change.

## Consequences

Async hook tests neither warn about unwrapped updates nor stop before query-driven rendering commits.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/test/testkit.tsx:29`, `src/test/testkit.tsx:30`, `src/test/testkit.tsx:31`, `src/test/testkit.tsx:38`, `src/test/testkit.tsx:39`, `src/test/testkit.tsx:40`, `src/test/testkit.tsx:41`, `src/test/testkit.tsx:42`

```text
// Flush pending microtasks (query resolution, mutation callbacks) inside act so
// their state updates don't warn. Several rounds cover TanStack's chained
// fetch → resolve → effect updates.
// Flush one MACROTASK tick inside act. TanStack's fetch → resolve → notify
// chain ends in a scheduled task, and React commits the resulting update on
// the next tick — so a query that starts AFTER the first render (a key that
// changes, a disabled query that becomes enabled) only reaches the component
// after a macrotask, not after the microtask rounds `flush()` does.
```
