---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0109-route-manifest-ownership-and-mobile-reachability.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d273b3ea92be626c4e3197b8920b99793f88e940acbf6e214f35513d83791a74
---

# Frontend ADR-0109: Route manifest ownership and mobile reachability

## Context

Routes, navigation groups, command-palette entries, and mobile navigation must stay synchronized as the console evolves.

## Decision

Keep one ordered route manifest, derive all navigation surfaces from it, and place the wide Playground entry in mobile overflow to preserve reachability on narrow viewports.

## Consequences

Adding a route updates every navigation surface, display order follows the job workflow, and no visible route disappears from mobile chrome.

See [archived source comments](archive/source-comments/0109-route-manifest-ownership-and-mobile-reachability.md).
