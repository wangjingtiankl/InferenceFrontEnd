---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0126-app-route-loading-and-coverage.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c02cad127a85e4ee0a8c1b8418728ab95c1b883f5b35e1eb204275ed5aa1a40f
---

# Frontend ADR-0126: App route loading and coverage

## Context

Top-level route declarations, manifest-derived index routes, and the per-route Suspense wrapper in src/App.tsx.

## Decision

Keep route chunks lazy, derive index routes from ROUTE_MANIFEST with an exhaustive Record<NavPath> page map, and put RouteErrorBoundary outside Suspense with a stable loading fallback.

## Consequences

The initial download is the shell plus the current route; missing or renamed manifest pages fail typecheck; lazy-load failures remain route-local and the layout does not flash.

See [archived source comments](archive/source-comments/0126-app-route-loading-and-coverage.md).
