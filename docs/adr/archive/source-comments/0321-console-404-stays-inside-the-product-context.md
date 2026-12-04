---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0321-console-404-stays-inside-the-product-context.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b07774622b4b0fcf16f5f994fdddc9c789f7a942e13347d4e687dc9385233a32
---

# Frontend ADR-0321: Console 404 stays inside the product context

## Context

Invalid or stale in-console deep links currently reach the console wildcard route rather than the public marketing site.

## Decision

The not-found surface remains inside the console shell and offers both previous-page and dashboard exits.

## Consequences

A navigation mistake must not throw an authenticated user out of the product context, and both recovery paths must remain available when history is unusable.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/NotFound.tsx:5`

```text
/**
 * 控制台内 404 — 深链失效/手滑输错时留在控制台上下文里，
 * 提供“上一页 / 回总览”双出口，而不是被踢回公共营销首页。
 */
```
