---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0471-announcement-visibility-projection-and-operator-boundary.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6e98e30dc808039cdd446bbe768ea10873e5c0011a478dab567c0019bf582124
---

# Frontend ADR-0471: Announcement visibility projection and operator boundary

## Context

The public announcement board and operator CRUD surface have different visibility rules.

## Decision

Public reads expose only live rows, pinned first, and omit operator internals. Scheduled rows stay hidden until their window. Admin reads and writes preserve the full projection and roster boundary.

## Consequences

Visitors cannot see scheduled or administrative data, while operators can exercise the complete lifecycle.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/announcements.test.ts:1`, `mock/announcements.test.ts:2`, `mock/announcements.test.ts:3`, `mock/announcements.test.ts:4`, `mock/announcements.test.ts:5`, `mock/announcements.test.ts:20`, `mock/announcements.test.ts:21`, `mock/announcements.test.ts:28`

```text
// Announcements board contract — the mock twins of the backend's
// announcements module: public GET /announcements serves only live rows
// (window evaluated server-side), pinned first; /admin/announcements is the
// operator CRUD surface (mock models the 401 boundary AND the roster 403 —
// see handlers/announcements.ts).
// Seed: pinned activity + live announcement visible; the scheduled row
// (window opens in a week) must NOT leak to the public board.
// Public projection carries no operator internals.
```

### `mock/rows.ts:563`, `mock/rows.ts:564`, `mock/rows.ts:565`, `mock/rows.ts:566`

```text
// platform announcements mirror — the backend's announcements module rows.
// Platform-level broadcast board: deliberately NO orgId (identical for every
// reader incl. unauthenticated landing visitors). startsAt/endsAt form the
// publish window (NULL start = live now, NULL end = permanent).
```
