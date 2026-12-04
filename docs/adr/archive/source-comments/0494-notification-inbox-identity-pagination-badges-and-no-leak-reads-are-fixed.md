---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0494-notification-inbox-identity-pagination-badges-and-no-leak-reads-are-fixed.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ca8efce37b55041fc905f1d8f36ff0b83c6425f7c0609e3a7aadccb85c755ffd
---

# Frontend ADR-0494: Notification inbox identity, pagination, badges, and no-leak reads are fixed

## Context

The inbox is per session user and org.

## Decision

Recipient comes from the session; lists honor status/limit/cursor newest-first. unreadTotal ignores list filters and counts unread unarchived rows. Another user’s row shares the missing-row 404.

## Consequences

Badges stay stable and callers cannot enumerate foreign notifications.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/core/keysNotify.ts:87`, `mock/handlers/core/keysNotify.ts:88`, `mock/handlers/core/keysNotify.ts:89`, `mock/handlers/core/keysNotify.ts:90`, `mock/handlers/core/keysNotify.ts:91`, `mock/handlers/core/keysNotify.ts:92`, `mock/handlers/core/keysNotify.ts:116`, `mock/handlers/core/keysNotify.ts:117`, `mock/handlers/core/keysNotify.ts:133`, `mock/handlers/core/keysNotify.ts:134`

```text
// ── Notifications — the hub's in-app inbox (GET /notifications/inbox +
//    POST /notifications/inbox/:notificationId/read) plus the two product-side
//    write routes (read-all + archive). All are per-user AND per-org, exactly
//    like the vendored hub: the recipient comes from the session, never from
//    the caller. `status`/`limit`/`cursor` are honored the way listInbox
//    honors them (newest first, cursor = last id of the page). ──
// unreadTotal = this user's unread count for the org (read_at IS NULL AND
// archived_at IS NULL) — a badge number, unaffected by ?status= or ?cursor=.
// Another user's notification is a 404, indistinguishable from a
// nonexistent one — same no-existence-leak rule as the hub.
```
