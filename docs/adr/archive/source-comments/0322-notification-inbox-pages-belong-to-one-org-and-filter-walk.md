---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0322-notification-inbox-pages-belong-to-one-org-and-filter-walk.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b514e5f250265254ba8caa0345e54b87becfee39c8f6adaf5ca72eddd1ff9c02
---

# Frontend ADR-0322: Notification inbox pages belong to one org and filter walk

## Context

The inbox renders per-user notices with optional action links and read or archive controls. Page one is a query per status filter and later pages append through a cursor equal to the last notification id.

## Decision

A walk is identified by org plus status and carries that identity in state. A response arriving after the walk changes is dropped rather than rendered, appended, or allowed to advance the cursor. Opening a notice does not mutate it; action links only navigate, unread totals are org-wide rather than page statistics, and top-up links preserve their prefilled amount.

## Consequences

Late pages must never mix organizations or filters, bulk and per-item writes must remain distinct, archived items lose write affordances, action links must not pay or mutate implicitly, and tests need a macrotask settle inside act for TanStack observer notifications.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/notifications.test.tsx:1`, `src/pages/notifications.test.tsx:2`, `src/pages/notifications.test.tsx:3`, `src/pages/notifications.test.tsx:4`, `src/pages/notifications.test.tsx:18`, `src/pages/notifications.test.tsx:19`, `src/pages/notifications.test.tsx:20`, `src/pages/notifications.test.tsx:36`, `src/pages/notifications.test.tsx:37`, `src/pages/notifications.test.tsx:51`, `src/pages/notifications.test.tsx:52`, `src/pages/notifications.test.tsx:53`, `src/pages/notifications.test.tsx:54`, `src/pages/notifications.test.tsx:61`, `src/pages/notifications.test.tsx:62`, `src/pages/notifications.test.tsx:80`, `src/pages/notifications.test.tsx:81`, `src/pages/notifications.test.tsx:88`, `src/pages/notifications.test.tsx:175`, `src/pages/notifications.test.tsx:176`, `src/pages/notifications.test.tsx:243`, `src/pages/notifications.test.tsx:246`, `src/pages/notifications.test.tsx:247`, `src/pages/notifications.test.tsx:279`, `src/pages/notifications.test.tsx:300`, `src/pages/notifications.test.tsx:301`, `src/pages/notifications.test.tsx:302`, `src/pages/notifications.test.tsx:320`, `src/pages/notifications.test.tsx:342`, `src/pages/notifications.test.tsx:343`, `src/pages/notifications.test.tsx:410`, `src/pages/notifications.test.tsx:411`, `src/pages/notifications.test.tsx:412`

```text
// Notifications inbox — the console surface that makes a delivered notice
// readable (and its `data.actionUrl` clickable). Rendered through the console's
// own providers, with the resource fetchers stubbed at the network seam and
// i18n echoing keys, so assertions target keys and the notice's own copy.
// The real module stays real (the locale store calls initReactI18next); only
// the hook is stubbed, to echo keys with their interpolated params — so an
// assertion can name the string shown AND the figure it was handed.
// Page size the paginated scenarios get served in — smaller than the page's
// own INBOX_PAGE_SIZE so a two-page walk fits in a handful of fixtures.
// The key factory and `notificationActionPath` stay real — the page builds
// its query key with them and derives the action through them; only the
// network calls are stubbed. fetchInbox mirrors the hub's keyset walk:
// cursor = last id of the previous page, nextCursor null when the walk ends.
// The hub splits the inbox by status: unread = never read and never
// archived, read = read and not archived, archived = archived.
// Mirrors the hub: the org-wide unread count (read_at IS NULL AND
// archived_at IS NULL), not a page statistic.
// Mirrors the backend: the POST flips read_at, the next list read shows it.
// flush() drains microtasks; one macrotask round inside act lets TanStack's
// deferred observer notifications commit the post-resolution render.
// Not the route error boundary.
// Only the item that HAS an action renders a link — the copy-only notice
// renders with none (no dead button).
// The POST went to the org-scoped read route with THIS notice's id…
// The click lands on the console's top-up page with the pre-fill intact —
// the reminder's whole point (`useWallet` reads `?topup=` and pre-fills the
// amount; see billing/useWallet.test.tsx, the '?topup deep link' describe).
// One POST to the bulk route — NOT three calls to the per-item route.
// Archived rows are neither unread nor markable — the badge and both write
// buttons drop away, and the status chip reads 'archived'.
// Now the stale page lands. It belongs to the OLD (status=all) walk, so it
// must be dropped: the read notices are not part of this inbox, and the
// current walk's cursor must not advance on a page it never asked for.
```

### `src/pages/Notifications.tsx:37`, `src/pages/Notifications.tsx:44`, `src/pages/Notifications.tsx:49`, `src/pages/Notifications.tsx:77`, `src/pages/Notifications.tsx:78`, `src/pages/Notifications.tsx:80`, `src/pages/Notifications.tsx:81`, `src/pages/Notifications.tsx:82`, `src/pages/Notifications.tsx:83`, `src/pages/Notifications.tsx:84`, `src/pages/Notifications.tsx:85`, `src/pages/Notifications.tsx:86`, `src/pages/Notifications.tsx:87`, `src/pages/Notifications.tsx:112`, `src/pages/Notifications.tsx:113`, `src/pages/Notifications.tsx:124`, `src/pages/Notifications.tsx:125`, `src/pages/Notifications.tsx:126`, `src/pages/Notifications.tsx:127`

```text
/** One page of the inbox. The hub caps a page at 100; 50 is one screen of
 *  notices and keeps the console's single-shot read honest. Page 1 rides
 *  useOrgQuery per status filter; "load more" continues the SAME keyset walk
 *  by echoing nextCursor back (the hub's cursor is the last notification id,
 *  stable across pages) — same pattern as billing's inference lines. */
/** The empty appended-pages list — a module-level constant so the memo over
 *  the items below actually holds (an inline `[]` is a new identity every
 *  render). */
/**
 * In-app notifications inbox — the console's read surface for the notifications
 * hub (`GET /notifications/inbox`).
 *
 * It is an inbox of NOTICES: alerts, billing reminders and operational events
 * the platform sent this org, per-user. Opening one does nothing; an item that
 * carries an action (`data.actionUrl`) links to the console page that fixes the
 * condition — that is the whole point of the refill reminder, whose link lands
 * on `/billing?topup=<shortfall>` already pre-filled. Nothing here pays, tops
 * up or collects anything: the link only navigates.
 */
// "Load more" walk state: page 1 is the query; the appended pages live in
// the walk's own state.
// A walk is identified by the org + the status filter it belongs to, and the
// state CARRIES that identity. A page that lands after the walk moved on (an
// org switch, a status change) therefore belongs to an inbox that is no
// longer on screen: it is never rendered, never appended to the current
// walk, and never advances the current cursor. No ref, no reset race — the
// identity decides what is visible. The identity and the guarded transitions
// live in @/lib/keyset-walk (one owner; the audit trail and the billing
// lines share it).
// The walk this page belongs to — captured at the click, so a response
// that arrives after the walk moved on knows which inbox it serves.
// The walk moved on under us (an org switch or a status change): this
// page belongs to an inbox that is no longer on screen. Dropping it
// keeps ONE org's notices under ONE header and keeps the cursor from
// advancing a walk that no longer exists.
```
