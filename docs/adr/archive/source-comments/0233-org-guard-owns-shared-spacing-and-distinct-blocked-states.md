---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0233-org-guard-owns-shared-spacing-and-distinct-blocked-states.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ad812ae362c2559faa5a7a9e62ec32005a5631251c72a1625d9ee0825497e7bc
---

# Frontend ADR-0233: Org guard owns shared spacing and distinct blocked states

## Context

Many pages render the same no-org guard but supply only copy.

## Decision

Keep predicates, states, action, and placeholder inset in the guard. Distinguish empty-cache fetch error, loading, and missing active org; a stale-but-usable org list is not blocked.

## Consequences

Pages cannot drift in spacing or behavior, and transient cache state does not incorrectly lock the console.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/OrgGuard.tsx:36`, `src/components/OrgGuard.tsx:43`, `src/components/OrgGuard.tsx:61`, `src/components/OrgGuard.tsx:71`, `src/components/OrgGuard.tsx:72`

```text
/** Per-page copy only — the guard owns predicate, states, and the action. */
/**
   * Inset for the placeholder — the guard owns it so every console page that
   * renders `node` sits the same distance from the shell edge. Defaults to
   * `m-4`; pass a value only to genuinely override it.
   */
/**
 * "Org context not ready" for org-scoped surfaces: render `node` in place of
 * the page body until an org context is usable. Distinct blocked states:
 * `error` (orgs fetch failed with an empty cache — retry via refresh),
 * `loading` (orgs still loading), `missing` (no active org — picker handoff).
 */
// Org list fetch failed with nothing usable cached — retry before any
// org-scoped content; a stale-but-usable orgs list is not blocked.
```
