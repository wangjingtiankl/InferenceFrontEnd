---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0279-unread-badge-shares-the-notifications-query-and-reads-the-server-total.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 420160f2e68f9c5663ea81602f5b10611c4c075fd57597252b62be44ac778eb7
---

# Frontend ADR-0279: Unread badge shares the notifications query and reads the server total

## Context

The badge and notifications page should not maintain separate unread-cache views.

## Decision

Use the same unread key and parameters, read unreadTotal rather than estimating from page one, and skip without an org.

## Consequences

The badge reflects organization-wide unread count and benefits from the existing cache.

See [archived source comments](archive/source-comments/0279-unread-badge-shares-the-notifications-query-and-reads-the-server-total.md).
