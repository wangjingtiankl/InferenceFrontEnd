---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0494-notification-inbox-identity-pagination-badges-and-no-leak-reads-are-fixed.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c335ab9297839d4e7ed4f36c122fbfdd82435973acbb2ac203f3bf1a0784fb6a
---

# Frontend ADR-0494: Notification inbox identity, pagination, badges, and no-leak reads are fixed

## Context

The inbox is per session user and org.

## Decision

Recipient comes from the session; lists honor status/limit/cursor newest-first. unreadTotal ignores list filters and counts unread unarchived rows. Another user’s row shares the missing-row 404.

## Consequences

Badges stay stable and callers cannot enumerate foreign notifications.

See [archived source comments](archive/source-comments/0494-notification-inbox-identity-pagination-badges-and-no-leak-reads-are-fixed.md).
