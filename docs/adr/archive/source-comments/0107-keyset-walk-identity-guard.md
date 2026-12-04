---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0107-keyset-walk-identity-guard.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f6f9c42fa9e1abc686d15b6ba65d946311357033563c0f73db63b12fe4423435
---

# Frontend ADR-0107: Keyset walk identity guard

## Context

A load-more response can arrive after filters or organization context have changed, when its page belongs to a list no longer on screen.

## Decision

Give each walk an identity derived from all list-defining inputs and allow a response to mutate only the still-current walk; carry payload and restart state with that identity.

## Consequences

Stale pages cannot mix rows under a new header or overwrite its cursor, while all shared list call sites use one collision-resistant implementation.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/keyset-walk.test.ts:1`, `src/lib/keyset-walk.test.ts:2`, `src/lib/keyset-walk.test.ts:3`, `src/lib/keyset-walk.test.ts:4`, `src/lib/keyset-walk.test.ts:6`, `src/lib/keyset-walk.test.ts:7`, `src/lib/keyset-walk.test.ts:8`

```text
// Guards the keyset walk's ONE rule: a response may only touch the walk that
// is still current. A page that arrives after the walk moved on belongs to a
// list that is no longer on screen — merging it would put two lists under one
// header and advance a cursor that no longer exists.
// This is the leaf the audit trail, the notification inbox and the billing
// inference lines all share; the billing lines used to carry their own copy
// WITHOUT the guard, which is the incident this suite pins.
```

### `src/lib/keyset-walk.ts:1`, `src/lib/keyset-walk.ts:2`, `src/lib/keyset-walk.ts:4`, `src/lib/keyset-walk.ts:5`, `src/lib/keyset-walk.ts:6`, `src/lib/keyset-walk.ts:7`, `src/lib/keyset-walk.ts:8`, `src/lib/keyset-walk.ts:9`, `src/lib/keyset-walk.ts:11`, `src/lib/keyset-walk.ts:12`, `src/lib/keyset-walk.ts:13`, `src/lib/keyset-walk.ts:14`, `src/lib/keyset-walk.ts:16`, `src/lib/keyset-walk.ts:17`, `src/lib/keyset-walk.ts:18`, `src/lib/keyset-walk.ts:19`, `src/lib/keyset-walk.ts:20`, `src/lib/keyset-walk.ts:21`, `src/lib/keyset-walk.ts:30`, `src/lib/keyset-walk.ts:53`, `src/lib/keyset-walk.ts:75`, `src/lib/keyset-walk.ts:90`, `src/lib/keyset-walk.ts:106`, `src/lib/keyset-walk.ts:119`, `src/lib/keyset-walk.ts:134`

```text
// The keyset walk — the single source of truth for "load more" over a
// cursor-paginated list.
// A walk is "page 1 plus the pages I appended". The backend's cursor is a
// position inside a snapshot, so a walk belongs to exactly ONE thing (an org,
// a filter set, a date range — whatever the list's identity is made of). If the
// walk moves on while a page is still in flight, that page serves a list that
// is no longer on screen: appending it would mix two lists under one header
// and would advance a cursor that no longer exists.
// This module owns that identity and the ONE rule that follows from it —
// a response may only touch the walk that is still current. It is a pure leaf
// (no React, no imports): each call site keeps its own useState shell and asks
// this module for the decision.
// Three call sites share it, and they used to carry three verbatim copies of
// the same logic (the audit trail, the notification inbox, the billing
// inference lines). Two of them had the identity guard; the third did not, so
// a filter change during an in-flight "load more" mixed the old rows into the
// new table and overwrote the new cursor with the old one. One owner, one
// shape, one rule.
/**
 * Build a walk's identity from the things that, when changed, start a new walk.
 * `null`/`undefined` collapse to '' so an absent org reads the same as an
 * empty one — an org-scoped list has no walk until an org exists.
 *
 * Each part carries its own length, so the parts are unambiguous: a filter
 * value that happens to contain the separator cannot collide with a different
 * split of the same parts. (The audit filters are free text from the URL, so
 * this is a real input, not a theoretical one.)
 */
/**
 * The walk's state. `extra` holds the pages appended beyond page 1; `cursor`
 * is what the next "load more" asks with.
 *
 * `P` is the walk's own payload — state that belongs to the walk but is not
 * walk mechanics (the billing lines carry the snapshot pair they must echo
 * back). It rides in the same object so a walk can never hold a fresh cursor
 * beside a stale payload.
 */
/**
 * A fresh walk: nothing appended yet, no error, no load in flight.
 *
 * The payload travels with the walk — `startWalk` is how a walk begins and how
 * a refetched page 1 restarts one (the appended pages are dropped, because
 * they belong to the page 1 that was replaced).
 */
/**
 * Is the state on screen still the current walk? A walk whose identity no
 * longer matches belongs to a list that has moved on — its pages must not be
 * rendered under the new header.
 */
/**
 * Mark a "load more" as in flight — only while this walk is still current.
 * A request that belongs to a walk that has moved on must not put the UI into
 * a loading state it can never leave.
 */
/**
 * Append a page and advance the cursor — only while this walk is still
 * current. A page that arrives after the walk moved on is dropped, not merged:
 * that is what keeps ONE list under ONE header.
 */
/**
 * Record a failed "load more" — only while this walk is still current. An
 * error from a walk that has moved on belongs to a list nobody is looking at.
 */
```
