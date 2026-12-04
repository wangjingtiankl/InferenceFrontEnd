---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0486-announcements-are-platform-level-and-operator-mutations-are-roster-gated.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: da74e7db27653636da872b8b28d43b1364c44daa1aea2905f1ba0965b37f43d7
---

# Frontend ADR-0486: Announcements are platform-level and operator mutations are roster-gated

## Context

The public board is platform-level; admin mutations use the operator roster.

## Decision

Anonymous readers list live items, pinned first then newest, capped at 20. Admin calls return 401 when anonymous and 403 admin-guard.NOT_OPERATOR for non-operators.

## Consequences

Landing pages work pre-auth and direct calls preserve backend authorization.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/announcements.ts:1`, `mock/handlers/announcements.ts:2`, `mock/handlers/announcements.ts:3`, `mock/handlers/announcements.ts:4`, `mock/handlers/announcements.ts:6`, `mock/handlers/announcements.ts:7`, `mock/handlers/announcements.ts:8`, `mock/handlers/announcements.ts:9`, `mock/handlers/announcements.ts:10`, `mock/handlers/announcements.ts:49`, `mock/handlers/announcements.ts:66`, `mock/handlers/announcements.ts:67`

```text
// Platform announcements board — the mock twin of the backend's
// src/modules/announcements (public GET /announcements + operator
// /admin/announcements CRUD). Platform-level rows: NO org scoping, the
// public list serves unauthenticated readers.
// Operator gating: the real backend 403s non-operators via the global
// admin-guard roster (admin-guard.NOT_OPERATOR). The mock models that roster
// now: the declared operators (mock/operators.ts) pass, every other signed-in
// user is refused with the same 403. The 401 unauthenticated boundary is
// modeled too.
/** The gate every /admin/announcements handler runs first — the backend's
 *  admin-guard: an anonymous caller gets 401, a signed-in non-operator gets
 *  403 admin-guard.NOT_OPERATOR, only a roster member proceeds. Returns the
 *  operator, or null once the refusal has been written. */
// GET /announcements — the public board: live items, pinned first then
// newest, capped at 20. public: true — the landing page reads it pre-auth.
```
