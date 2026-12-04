---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0129-anonymous-protected-route-page-views.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1c685cb060001e34c9299cf70b62180d8089769ca485a84e6d92bc9396aca420
---

# Frontend ADR-0129: Anonymous protected-route page views

## Context

PageViewBeacon is mounted inside Protected and reports route changes.

## Decision

Emit only anonymous page_view events for protected routes; exclude public pages and omit org, user, and query identity.

## Consequences

Public traffic remains on the anonymous funnel path and page-view reporting cannot become a user or tenant tracking surface.

See [archived source comments](archive/source-comments/0129-anonymous-protected-route-page-views.md).
