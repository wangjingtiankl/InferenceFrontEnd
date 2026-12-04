---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0467-notification-badge-counts-and-action-links.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 74e52d924168120f94e0dcfa560f7c749ac7b93af2735875e2d51b26cdc19531
---

# Frontend ADR-0467: Notification badge counts and action links

## Context

The inbox combines org-wide unread state with per-page results and optional actions.

## Decision

unreadTotal is the org-wide unread badge count, independent of page statistics or read filtering. A notification action is carried in data.actionUrl; there is no url column.

## Consequences

The console can render badge counts and linked or copy-only notices without inventing fields.

See [archived source comments](archive/source-comments/0467-notification-badge-counts-and-action-links.md).
