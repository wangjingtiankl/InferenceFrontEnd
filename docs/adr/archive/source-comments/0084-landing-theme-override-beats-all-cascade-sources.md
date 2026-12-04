---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0084-landing-theme-override-beats-all-cascade-sources.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 87b89abcc7c8cb15f9386151942f659269a0d39713ee6eea55179efa7dc0bdab
---

# Frontend ADR-0084: Landing theme override beats all cascade sources

## Context

Landing has a distinct dark background but must beat root, .dark and no-JS media-query sources.

## Decision

Scope the landing override strongly enough for all three while leaving console values unchanged.

## Consequences

New selectors/import order can break it; console tokens remain independently owned.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/styles/late.css:245`

```text
/* ── Landing 改版（评价采纳）────────────────────────────────────────────
   1) 暗色抬升：Landing 作用域内 --enterprise-bg #000 → #0b0b0f（控制台主题值不动）。
      需同时压过三个来源：:root 默认、.dark 显式类、prefers-color-scheme 无 JS 回退。 */
```
