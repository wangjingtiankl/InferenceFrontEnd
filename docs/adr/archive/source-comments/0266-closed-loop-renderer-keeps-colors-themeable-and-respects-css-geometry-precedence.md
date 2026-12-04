---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0266-closed-loop-renderer-keeps-colors-themeable-and-respects-css-geometry-precedence.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 75ac494b0bb44655b8770ccbf4ac9c255080511b3388876fc6111a206c051b4a
---

# Frontend ADR-0266: Closed-loop renderer keeps colors themeable and respects CSS geometry precedence

## Context

The renderer updates SVG attributes and styles every frame under class-driven themes.

## Decision

Keep colors as var/color-mix expressions and use custom properties for gate geometry because CSS geometry overrides presentation attributes.

## Consequences

Theme changes remain live and script updates are not hidden by the stylesheet.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/render.ts:11`, `src/components/closedLoop/render.ts:574`

```text
// 颜色一律写表达式（var(...) / color-mix），不落具体色值：换肤由 CSS 自己解析。
// 写 --gcw / --gcx 而不是改 x / width：CSS 几何属性会盖掉表现属性。
```
