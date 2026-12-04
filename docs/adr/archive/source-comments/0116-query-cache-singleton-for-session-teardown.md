---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0116-query-cache-singleton-for-session-teardown.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5535ad00b6f487da4f55918db5a6da4f58a568dba1ea1f31b06778d677c2332d
---

# Frontend ADR-0116: Query cache singleton for session teardown

## Context

Session teardown must clear all cached tenant data without threading a QueryClient through the component tree.

## Decision

Expose one module-level QueryClient that session code can clear directly.

## Consequences

Logout, definitive session loss, and account switches cannot leave prior-tenant query data in memory.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/queryClient.ts:3`, `src/lib/queryClient.ts:4`

```text
// Module-level singleton so session teardown (src/lib/session.ts) can clear
// the cache without prop-drilling from main.tsx.
```
