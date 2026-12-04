---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0304-audit-history-is-a-read-only-identity-scoped-keyset-walk.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0c9c879b40ff3598dde1f5894877febd3ca6269a1babfbe15eefa2501df489f9
---

# Frontend ADR-0304: Audit history is a read-only identity-scoped keyset walk

## Context

The audit page exposes the platform-owned mutation ledger through a URL-filtered, newest-first list. Tests exercise the wire semantics and the asynchronous walk, not a client-written audit record.

## Decision

Filters remain shareable URL state, with calendar days converted to instants only at the request edge. The cursor is the previous page id, total is meaningful only on page one because the backend applies the cursor to the count, and the shared keyset-walk identity is org plus filter set so late pages cannot mutate a newer walk.

## Consequences

The console must not recompute a global total from later pages, must not merge a response after an org or filter switch, and must keep the audit surface read-only. Reproducible links and first-page totals depend on preserving these wire semantics.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/Audit.test.tsx:1`, `src/pages/Audit.test.tsx:3`, `src/pages/Audit.test.tsx:4`, `src/pages/Audit.test.tsx:5`, `src/pages/Audit.test.tsx:6`, `src/pages/Audit.test.tsx:7`, `src/pages/Audit.test.tsx:8`, `src/pages/Audit.test.tsx:9`, `src/pages/Audit.test.tsx:10`, `src/pages/Audit.test.tsx:11`, `src/pages/Audit.test.tsx:12`, `src/pages/Audit.test.tsx:13`, `src/pages/Audit.test.tsx:14`, `src/pages/Audit.test.tsx:16`, `src/pages/Audit.test.tsx:17`, `src/pages/Audit.test.tsx:18`, `src/pages/Audit.test.tsx:30`, `src/pages/Audit.test.tsx:31`, `src/pages/Audit.test.tsx:32`, `src/pages/Audit.test.tsx:48`, `src/pages/Audit.test.tsx:54`, `src/pages/Audit.test.tsx:55`, `src/pages/Audit.test.tsx:56`, `src/pages/Audit.test.tsx:57`, `src/pages/Audit.test.tsx:58`, `src/pages/Audit.test.tsx:130`, `src/pages/Audit.test.tsx:149`, `src/pages/Audit.test.tsx:205`, `src/pages/Audit.test.tsx:206`, `src/pages/Audit.test.tsx:207`, `src/pages/Audit.test.tsx:288`, `src/pages/Audit.test.tsx:289`

```text
// The audit trail page — the console surface over GET /audit/entries.
// What is pinned here (the three wire facts the page must NOT re-derive, and
// the walk they belong to):
//  · `total` is only the FIRST page's number — the backend counts WITH the
//    cursor condition applied, so it shrinks page by page. The header count
//    must stay on page 1's figure;
//  · `id` is the keyset cursor — "load more" asks for the rows after the last
//    id of the previous page, and the affordance disappears when the walk
//    ends;
//  · `action` takes the 'family.*' prefix form — the page forwards the
//    filter, it does not glob it itself;
//  · a walk that changed under an in-flight request (a filter change) drops
//    the stale page: another filter set's rows never land under this header.
// Rendered through the console's own providers, with the resource fetcher
// stubbed at the network seam and i18n echoing keys, so assertions target
// keys and the rows' own copy.
// The real module stays real; only the hook is stubbed to echo keys with
// their interpolated params — so an assertion can name the string shown
// AND the figure it was handed.
/** Holds the next CURSOR-bearing request open, so the test can change the
   *  filter set while the page is still walking. */
// The key factory stays real — the page builds its query key with it; only
// the network call is stubbed. fetchAuditEntries mirrors the mounted
// SaasKit module: the cursor is the last id of the previous page, nextCursor
// is null when the walk ends, and `total` counts WITH the cursor condition
// applied (so it shrinks page by page).
/** flush() drains microtasks; one macrotask round inside act lets TanStack's
 *  deferred observer notifications commit the post-resolution render. */
/** React tracks the input value itself — set it through the native setter so
 *  the synthetic onChange fires. */
// …but the count stayed on page 1's figure: the backend's total shrinks
// page by page (it counts WITH the cursor condition), so the page's later
// totals are NOT a total of anything.
// Now the stale page lands. It belongs to the OLD (unfiltered) walk, so
// it must be dropped: the deployment rows are not part of this trail.
```

### `src/pages/Audit.tsx:36`, `src/pages/Audit.tsx:40`, `src/pages/Audit.tsx:45`, `src/pages/Audit.tsx:55`, `src/pages/Audit.tsx:111`, `src/pages/Audit.tsx:112`, `src/pages/Audit.tsx:114`, `src/pages/Audit.tsx:115`, `src/pages/Audit.tsx:116`, `src/pages/Audit.tsx:117`, `src/pages/Audit.tsx:118`, `src/pages/Audit.tsx:119`, `src/pages/Audit.tsx:120`, `src/pages/Audit.tsx:166`, `src/pages/Audit.tsx:167`, `src/pages/Audit.tsx:176`, `src/pages/Audit.tsx:177`, `src/pages/Audit.tsx:178`, `src/pages/Audit.tsx:179`

```text
/** One page of the trail. The backend caps a page at 200; 50 keeps the list
 *  readable and the keyset walk honest. */
/** The empty appended-pages list — a module-level constant so the memo over
 *  the rows below actually holds (an inline `[]` is a new identity every
 *  render). */
/** The filter set the URL carries — `from`/`to` are calendar days, the wire
 *  wants instants, so the page converts at the edge. */
/**
 * The org's audit trail (`GET /audit/entries`).
 *
 * It is a READ surface: one row per mutating request plus the framework's own
 * org/member/subscription events, newest first. Nothing here mutates anything
 * — the rows are the platform's own record of who changed what.
 *
 * The filter set lives in the URL (action / resource family / actor / date
 * range) so a trail can be linked, reloaded and bookmarked. The wire's
 * `after`/`before` are instants; the page carries calendar days and converts.
 *
 * Pagination is the backend's keyset (`?cursor=` = the last id of the
 * previous page), walked with a "load more" button — the same shape the
 * notifications inbox and the billing lines use. `total` is only meaningful on
 * the FIRST page: the backend counts with the cursor condition applied, so it
 * shrinks page by page.
 */
// "Load more" walk state: page 1 is the query; the appended pages live in
// the walk's own state.
// A walk is identified by the org + the filter set it belongs to, and the
// state CARRIES that identity. A page that lands after the walk moved on (an
// org switch, a filter change) therefore belongs to a trail that is no longer
// on screen: it is never rendered, never appended to the current walk, and
// never advances the current cursor. No ref, no reset race — the identity
// decides what is visible. The identity and the guarded transitions live in
// @/lib/keyset-walk (one owner; the inbox and the billing lines share it).
// The walk this page belongs to — captured at the click, so a response
// that arrives after the walk moved on knows which trail it serves.
// The walk moved on under us (an org switch or a filter change): this
// page belongs to a trail that is no longer on screen. Dropping it keeps
// ONE org's ledger under ONE header and keeps the cursor from advancing
// a walk that no longer exists.
```
