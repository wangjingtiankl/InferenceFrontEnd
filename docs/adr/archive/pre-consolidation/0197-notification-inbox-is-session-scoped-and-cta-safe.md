---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0197-notification-inbox-is-session-scoped-and-cta-safe.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 891c13a94532ad80f589364026e2bfac578f34e15af588646e93d64876226302
---

# Frontend ADR-0197: Notification inbox is session-scoped and CTA-safe

## Context

The notifications resource and action-path tests cover inbox reads, counts, archive behavior, and free-form action URLs.

## Decision

Scope every route by authenticated user and org, keep unread count independent of status and cursor, return operation counts, preserve idempotent read and 404 isolation semantics, provide archive without unarchive, and whitelist action paths.

## Consequences

One user cannot act on another user notification, badge counts remain stable, and free-form backend JSON cannot redirect the console to another origin.

See [archived source comments](archive/source-comments/0197-notification-inbox-is-session-scoped-and-cta-safe.md).
