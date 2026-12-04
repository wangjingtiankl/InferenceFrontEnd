---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0322-notification-inbox-pages-belong-to-one-org-and-filter-walk.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 31aea6958564c92896a945804b1587a2ccff186174aa4718ce9323bd27c28b1c
---

# Frontend ADR-0322: Notification inbox pages belong to one org and filter walk

## Context

The inbox renders per-user notices with optional action links and read or archive controls. Page one is a query per status filter and later pages append through a cursor equal to the last notification id.

## Decision

A walk is identified by org plus status and carries that identity in state. A response arriving after the walk changes is dropped rather than rendered, appended, or allowed to advance the cursor. Opening a notice does not mutate it; action links only navigate, unread totals are org-wide rather than page statistics, and top-up links preserve their prefilled amount.

## Consequences

Late pages must never mix organizations or filters, bulk and per-item writes must remain distinct, archived items lose write affordances, action links must not pay or mutate implicitly, and tests need a macrotask settle inside act for TanStack observer notifications.

See [archived source comments](archive/source-comments/0322-notification-inbox-pages-belong-to-one-org-and-filter-walk.md).
