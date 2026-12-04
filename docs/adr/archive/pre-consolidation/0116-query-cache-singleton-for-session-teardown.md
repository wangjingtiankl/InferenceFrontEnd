---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0116-query-cache-singleton-for-session-teardown.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1074455b86192a2bc726dc5bad062234c43a6246caf41d06ec27ce0d646151c0
---

# Frontend ADR-0116: Query cache singleton for session teardown

## Context

Session teardown must clear all cached tenant data without threading a QueryClient through the component tree.

## Decision

Expose one module-level QueryClient that session code can clear directly.

## Consequences

Logout, definitive session loss, and account switches cannot leave prior-tenant query data in memory.

See [archived source comments](archive/source-comments/0116-query-cache-singleton-for-session-teardown.md).
