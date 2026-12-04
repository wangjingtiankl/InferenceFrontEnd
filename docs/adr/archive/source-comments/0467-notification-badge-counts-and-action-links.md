---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0467-notification-badge-counts-and-action-links.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d5f01bfe9a501d08adaff2d37ce19fb525a944b464698ecd12bb6f7b86d53587
---

# Frontend ADR-0467: Notification badge counts and action links

## Context

The inbox combines org-wide unread state with per-page results and optional actions.

## Decision

unreadTotal is the org-wide unread badge count, independent of page statistics or read filtering. A notification action is carried in data.actionUrl; there is no url column.

## Consequences

The console can render badge counts and linked or copy-only notices without inventing fields.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-acquisition.test.ts:117`, `mock/contract-acquisition.test.ts:121`, `mock/contract-acquisition.test.ts:136`

```text
// unreadTotal = the org-wide unread badge count (2 unread in seed).
// The reminder's call to action rides data.actionUrl verbatim (inApp.url is never served).
// status=read still reports the unread badge number — not a page statistic.
```

### `mock/rows.ts:523`, `mock/rows.ts:524`, `mock/rows.ts:525`, `mock/rows.ts:526`

```text
// notification_entries mirror — the wire shape GET /notifications/inbox
// serves, copied from the vendored hub's own declaration (camelCase, nullable
// timestamps). `data` is the free-form jsonb payload; a notice's call to
// action travels in `data.actionUrl` (there is no url column).
```

### `mock/seed/notifications.ts:10`, `mock/seed/notifications.ts:11`, `mock/seed/notifications.ts:12`

```text
// One row carries an ACTION (`data.actionUrl`, the backend pool reminder's
// shape: console-relative, pre-filled top-up); the others carry none, so
// mock mode exercises both the linked and the copy-only rendering.
```
