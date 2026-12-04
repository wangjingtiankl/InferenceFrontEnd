---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0109-route-manifest-ownership-and-mobile-reachability.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9ad575a6e0a5779aaeec7833101e488afd68e28f60bfbd745a2df23798313308
---

# Frontend ADR-0109: Route manifest ownership and mobile reachability

## Context

Routes, navigation groups, command-palette entries, and mobile navigation must stay synchronized as the console evolves.

## Decision

Keep one ordered route manifest, derive all navigation surfaces from it, and place the wide Playground entry in mobile overflow to preserve reachability on narrow viewports.

## Consequences

Adding a route updates every navigation surface, display order follows the job workflow, and no visible route disappears from mobile chrome.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/nav.test.ts:1`, `src/lib/nav.test.ts:2`, `src/lib/nav.test.ts:3`

```text
// Manifest invariants — the C3 drift was a visible route missing from both mobile
// sets (contracts). These assertions make that class of drift a test
// failure instead of a silent unreachable page.
```

### `src/lib/nav.ts:1`, `src/lib/nav.ts:2`, `src/lib/nav.ts:3`, `src/lib/nav.ts:4`, `src/lib/nav.ts:6`, `src/lib/nav.ts:7`, `src/lib/nav.ts:8`, `src/lib/nav.ts:9`, `src/lib/nav.ts:10`, `src/lib/nav.ts:11`, `src/lib/nav.ts:33`, `src/lib/nav.ts:34`

```text
// Route manifest — the ONE hand-maintained list of console top-level paths.
// Everything else derives from it: App.tsx index routes, desktop rail groups,
// mobile primary/overflow, command palette entries. Add a route by adding one entry —
// nav.test.ts fails if a visible route is unreachable from mobile chrome.
// Array order IS display order, grouped by job stage: solo first, then
// workflow (the model lifecycle in JTBD order: upload → data → train → eval →
// deploy — mirrors the dashboard step cards), then integrate (the "call it"
// surfaces — playground for trying, api-keys as the canonical key manager),
// then observe (runtime signals), then account (org admin + spend). Palette
// page order follows the same grouping.
// playground mobile:'overflow' — 演练场胶囊是底栏最宽一项，留作 primary 会在
// 390px 视口被右端渐隐裁切、≤360px 整个滚出视野；收进「更多」抽屉保证可达。
```
