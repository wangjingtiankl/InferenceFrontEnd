---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0197-notification-inbox-is-session-scoped-and-cta-safe.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3bb0a3fcd2572650299864ee86306bc1154daa50e4693d569d6b758a84fbc22b
---

# Frontend ADR-0197: Notification inbox is session-scoped and CTA-safe

## Context

The notifications resource and action-path tests cover inbox reads, counts, archive behavior, and free-form action URLs.

## Decision

Scope every route by authenticated user and org, keep unread count independent of status and cursor, return operation counts, preserve idempotent read and 404 isolation semantics, provide archive without unarchive, and whitelist action paths.

## Consequences

One user cannot act on another user notification, badge counts remain stable, and free-form backend JSON cannot redirect the console to another origin.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/notifications.test.ts:1`, `src/lib/resources/notifications.test.ts:2`, `src/lib/resources/notifications.test.ts:3`

```text
// `data.actionUrl` is free-form JSON written by whichever backend module
// produced the notice — the inbox renders it as a real link, so this pins the
// ONE boundary that keeps a row from becoming a redirect to another origin.
```

### `src/lib/resources/notifications.ts:1`, `src/lib/resources/notifications.ts:2`, `src/lib/resources/notifications.ts:3`, `src/lib/resources/notifications.ts:4`, `src/lib/resources/notifications.ts:11`, `src/lib/resources/notifications.ts:12`, `src/lib/resources/notifications.ts:13`, `src/lib/resources/notifications.ts:14`, `src/lib/resources/notifications.ts:15`, `src/lib/resources/notifications.ts:30`, `src/lib/resources/notifications.ts:61`, `src/lib/resources/notifications.ts:74`, `src/lib/resources/notifications.ts:86`

```text
// Resource module — the notifications hub's in-app inbox (/notifications/*).
// React-free. The wire shapes come from the generated OpenAPI contract
// (components['schemas']['Notification']), which the backend sources from the
// vendored hub's own declaration — so this file invents no field.
// All routes are org-scoped AND per-user: the hub filters user_id + org_id
// from the authenticated session, so the console cannot (and must not) name a
// recipient. `?orgId=` rides every call through apiFetch's `orgId` option.
// read-all/archive are the product `notifications-inbox` module's routes —
// the packaged hub ships the services but does not mount them.
/** Org-wide unread badge count (read_at IS NULL) — unaffected by ?status= or ?cursor=. */
/** Mark one notification read. Idempotent server-side; another user's id is a 404. */
/**
 * Archive one notification (dismissal — the row stays listable under
 * status=archived; there is no unarchive route). Idempotent; another
 * user's id is a 404.
 */
/**
 * The item's action target — the console path a notice wants the reader to
 * open (`data.actionUrl`), or null when it carries none.
 *
 * Only a CONSOLE-RELATIVE path is accepted. `data` is free-form JSON written by
 * whichever backend module produced the notice, and an inbox row must never be
 * able to turn into a redirect to another origin: an absolute URL (`https://…`),
 * a protocol-relative one (`//host/…`, an absolute URL in disguise) and a
 * backslash variant (`/\host/…` — browsers collapse `\` to `/`, so it IS
 * `//host/…` the moment the rendered href leaves the router) are all rejected,
 * as is any whitespace/control char. A notice without an action is normal —
 * it renders as copy only, which is what most notices are.
 */
```
