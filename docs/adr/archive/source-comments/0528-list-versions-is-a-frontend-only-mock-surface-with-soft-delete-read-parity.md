---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0528-list-versions-is-a-frontend-only-mock-surface-with-soft-delete-read-parity.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5572679570272408737306dc8ed738dd5dabb4e0ed31841af96a3ce45d3a1380
---

# Frontend ADR-0528: List-versions is a frontend-only mock surface with soft-delete read parity

## Context

Console calls list-versions though backend has no route.

## Decision

Mock fills the gap. Listing follows getModel and includes versions of deleted models; POST uses orgModel so writes cannot resurrect the parent.

## Consequences

Detail works in mock without an illegal write path.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/models.ts:90`, `mock/handlers/registry/models.ts:91`, `mock/handlers/registry/models.ts:97`, `mock/handlers/registry/models.ts:98`, `mock/handlers/registry/models.ts:99`, `mock/handlers/registry/models.ts:100`, `mock/handlers/registry/models.ts:101`, `mock/handlers/registry/models.ts:102`

```text
// NOTE: the real backend has no list-versions route; the console calls it, so
// the mock fills the gap (frontend-only surface).
// gh #79 — same parity reason as the detail read above: listVersions()
// gates on getModel(), which never filters lifecycleState, so the
// versions of a soft-deleted model still answer. The POST below keeps
// orgModel(): the console can only create a version under a model it can
// still see, and a write that resurrects a deleted row should not look
// legal in dev.
```
