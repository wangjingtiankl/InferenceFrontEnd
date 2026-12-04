---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0332-inference-lines-use-one-identity-guarded-keyset-walk.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7c5223b0895e2a4108ab2d49e0d837ce2d678e5883b37a92fe831e1a007cc4f8
---

# Frontend ADR-0332: Inference lines use one identity-guarded keyset walk

## Context

A filter or org change during an in-flight load-more previously mixed rows and cursors from different tables. Cursor and snapshot are meaningful only as a pair.

## Decision

Keep one shared keyset-walk owner, include org, filters and date window in walk identity, store cursor and snapshot together, and drop responses for obsolete walks.

## Consequences

Page one and load-more remain one consistent upper-bounded walk, and late responses cannot overwrite the current table or cursor.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/InferenceLinesCard.tsx:19`, `src/pages/billing/InferenceLinesCard.tsx:20`, `src/pages/billing/InferenceLinesCard.tsx:21`

```text
// Per-billed-unit inference lines (GET /billing/inference/lines). Page 1 rides
// useOrgQuery per committed filter set; "load more" continues the SAME keyset
// walk by echoing cursor + snapshotTime back — never a fresh walk mid-page.
```

### `src/pages/billing/useInferenceLines.test.tsx:1`, `src/pages/billing/useInferenceLines.test.tsx:2`, `src/pages/billing/useInferenceLines.test.tsx:3`, `src/pages/billing/useInferenceLines.test.tsx:4`, `src/pages/billing/useInferenceLines.test.tsx:5`, `src/pages/billing/useInferenceLines.test.tsx:6`, `src/pages/billing/useInferenceLines.test.tsx:7`, `src/pages/billing/useInferenceLines.test.tsx:8`, `src/pages/billing/useInferenceLines.test.tsx:9`, `src/pages/billing/useInferenceLines.test.tsx:10`, `src/pages/billing/useInferenceLines.test.tsx:48`, `src/pages/billing/useInferenceLines.test.tsx:49`, `src/pages/billing/useInferenceLines.test.tsx:50`, `src/pages/billing/useInferenceLines.test.tsx:51`, `src/pages/billing/useInferenceLines.test.tsx:52`, `src/pages/billing/useInferenceLines.test.tsx:172`, `src/pages/billing/useInferenceLines.test.tsx:173`, `src/pages/billing/useInferenceLines.test.tsx:202`, `src/pages/billing/useInferenceLines.test.tsx:203`, `src/pages/billing/useInferenceLines.test.tsx:204`

```text
// The billing inference lines' keyset walk — the ONE place the walk used to
// carry its own copy of the logic WITHOUT the identity guard the audit trail
// and the notification inbox have. A filter change during an in-flight "load
// more" mixed the old rows into the new table and overwrote the new cursor
// with the old one.
//
// This suite pins the guard: a page that arrives after the walk moved on is
// dropped — not merged. The walk's identity and its guarded transitions live
// in @/lib/keyset-walk now; this suite pins them at the call site that
// regressed.
// The key factory and usageWindow stay real — the hook builds its query key
// with them and derives its window from them; only the network call is
// stubbed. It mirrors the backend's keyset walk: the cursor is the last id
// of the previous page, and the snapshotTime is echoed back so the walk
// keeps one consistent upper bound.
// The walk asked with the cursor AND echoed the snapshot back — that pair
// is what keeps the walk on one consistent upper bound.
// Now the stale page lands. It belongs to the OLD (kind=all) walk, so it
// must be dropped: an occupancy cycle is not part of this table, and the
// current walk's cursor must not advance on a page it never asked for.
```

### `src/pages/billing/useInferenceLines.ts:18`, `src/pages/billing/useInferenceLines.ts:24`, `src/pages/billing/useInferenceLines.ts:35`, `src/pages/billing/useInferenceLines.ts:78`, `src/pages/billing/useInferenceLines.ts:79`, `src/pages/billing/useInferenceLines.ts:91`, `src/pages/billing/useInferenceLines.ts:92`, `src/pages/billing/useInferenceLines.ts:107`, `src/pages/billing/useInferenceLines.ts:108`, `src/pages/billing/useInferenceLines.ts:122`, `src/pages/billing/useInferenceLines.ts:123`, `src/pages/billing/useInferenceLines.ts:124`, `src/pages/billing/useInferenceLines.ts:125`

```text
/**
 * The walk's own payload — the state that belongs to the walk but is not walk
 * mechanics. It rides INSIDE the walk state (not beside it) so a fresh
 * cursor can never sit next to a stale snapshot.
 */
/** The snapshot the walk is bounded by — echoed back on every page request. */
/**
 * The per-billed-unit inference lines (GET /billing/inference/lines).
 *
 * Page 1 rides useOrgQuery per committed filter set; "load more" continues the
 * SAME keyset walk by echoing cursor + snapshotTime back — never a fresh walk
 * mid-page.
 *
 * The walk's identity (org + kind filter + deployment filter + the window) and
 * its guarded transitions live in @/lib/keyset-walk — one owner, shared with
 * the audit trail and the notification inbox. This hook used to carry its own
 * copy WITHOUT the identity guard, so a filter change during an in-flight
 * "load more" mixed the old rows into the new table and overwrote the new
 * cursor with the old one.
 */
// A refreshed page 1 starts a new walk: drop the appended pages and re-capture
// the cursor/snapshot pair from the response.
// Only the CURRENT walk's state reaches the screen — a walk whose identity
// no longer matches belongs to a table that has moved on.
// The walk this page belongs to — captured at the click, so a response
// that arrives after the walk moved on knows which table it serves.
// The walk moved on under us (an org switch, a filter change, a new
// window): this page belongs to a table that is no longer on screen.
// Dropping it keeps ONE filter set's lines under ONE header and keeps
// the cursor from advancing a walk that no longer exists.
```
