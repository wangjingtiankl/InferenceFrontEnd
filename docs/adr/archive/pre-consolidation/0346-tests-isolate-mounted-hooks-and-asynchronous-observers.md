---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0346-tests-isolate-mounted-hooks-and-asynchronous-observers.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 232551e45793b33fc86f7d1ccfd7105bd6b79e1718573f6851019f82b1bc8a5c
---

# Frontend ADR-0346: Tests isolate mounted hooks and asynchronous observers

## Context

Mounted org-scoped hooks can keep querying across tests, and TanStack Query batches observer notifications onto a macrotask after microtask flushing.

## Decision

Unmount hooks before resetting shared org state and settle query observers with a macrotask before assertions.

## Consequences

Call counts, seeded org state and rendered query results cannot leak between tests or be asserted before observers settle.

See [archived source comments](archive/source-comments/0346-tests-isolate-mounted-hooks-and-asynchronous-observers.md).
