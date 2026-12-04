---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0302-announcement-administration-is-roster-gated-and-backend-enforced.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7491f5050c7385b4b731e40652641eb8870f5af66303c1b683842263126736dd
---

# Frontend ADR-0302: Announcement administration is roster-gated and backend-enforced

## Context

The platform announcement editor is an operator-only URL surface rather than a navigation destination. It edits scheduled and expired rows as well as live ones, and its datetime inputs use local wall-clock values while the wire uses UTC instants.

## Decision

The backend admin roster is the authorization boundary; the page exposes an explicit forbidden state to non-operators. Live-window chips are display-only derivations, never enforcement, and cleared bounds map to null rather than a fabricated instant.

## Consequences

Hiding navigation is not a security control. Timezone conversion must remain lossless, scheduling changes must continue to defer to the backend, and a non-operator must receive a comprehensible refusal rather than a redirect loop.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/AdminAnnouncements.tsx:28`, `src/pages/AdminAnnouncements.tsx:39`, `src/pages/AdminAnnouncements.tsx:40`, `src/pages/AdminAnnouncements.tsx:102`, `src/pages/AdminAnnouncements.tsx:221`

```text
/**
 * Operator surface for the platform announcements board — publishes to
 * /admin/announcements behind the backend's admin-guard roster. Not in the
 * nav manifest: operators reach it by URL; a non-operator session gets the
 * explicit 403 state below, not a redirect maze.
 *
 * Rows are operator-facing (every row incl. scheduled/expired); the live
 * window shown per row is derived client-side for readability only — the
 * backend is the enforcement point.
 */
// datetime-local ↔ ISO wire format. Input values are local wall-clock;
// the wire carries UTC instants. '' ⇄ null (cleared = unbounded).
/** Label + control + hint — the form's one field row (the form-level error renders below, never per-field). */
/** Live-window chip — display-only derivation; the backend enforces. */
```
