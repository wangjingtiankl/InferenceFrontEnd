---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0126-app-route-loading-and-coverage.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bd9b88db5d7b786231591868f019f652e737614b7460ef884ba81271b3d9d487
---

# Frontend ADR-0126: App route loading and coverage

## Context

Top-level route declarations, manifest-derived index routes, and the per-route Suspense wrapper in src/App.tsx.

## Decision

Keep route chunks lazy, derive index routes from ROUTE_MANIFEST with an exhaustive Record<NavPath> page map, and put RouteErrorBoundary outside Suspense with a stable loading fallback.

## Consequences

The initial download is the shell plus the current route; missing or renamed manifest pages fail typecheck; lazy-load failures remain route-local and the layout does not flash.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/App.tsx:15`, `src/App.tsx:16`, `src/App.tsx:53`, `src/App.tsx:54`, `src/App.tsx:55`, `src/App.tsx:137`, `src/App.tsx:164`, `src/App.tsx:165`, `src/App.tsx:205`

```text
// 15+ top-level routes are lazy-loaded so initial download is only shell + current route.
// Vendor deps are split via vite manualChunks (see vite.config.ts).
// Component wiring for manifest index routes — Record<NavPath> makes tsc fail if a
// manifest entry has no page (or a stale key survives a rename). Detail routes carry
// no nav metadata, so they stay handwritten below.
/**
 * Explicit loading fallback — avoids white flash / layout shift.
 * Fixed min-height keeps Layout chrome stable while chunks load.
 * Chunk load failures hit the per-route RouteErrorBoundary first (see withSuspense);
 * the global ErrorBoundary (main.tsx) stays as last resort for Layout-level crashes.
 * Tailwind arbitrary: keep max(40vh,200px) without space (space requires max(40vh,_200px) or purge drops it).
 */
// Boundary sits OUTSIDE Suspense so lazy-chunk load failures (thrown during the
// suspended render, not a catchable promise) are also caught per-route.
/* index 路由由 nav.ts ROUTE_MANIFEST 派生 — 加页面只改 manifest + PAGES */
```
