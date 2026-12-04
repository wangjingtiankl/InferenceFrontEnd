---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0087-crosshair-writes-css-variables-directly.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: da65559e26f7f3a5aabe8e75d84d8d78d57448e96f0f6115d82094889e9362de
---

# Frontend ADR-0087: Crosshair writes CSS variables directly

## Context

Pointer coordinates update every mousemove; React state would rerender the page.

## Decision

Write --cx/--cy directly to style and hide the crosshair on touch/narrow screens.

## Consequences

The effect stays cheap at pointer frequency; moving it into state regresses performance.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/styles/late.css:348`

```text
/* hero 十字准星 — 鼠标跟随的测量线 + mono 坐标读数；--cx/--cy 由事件直写 style
   （不走 React state，避免每次 mousemove 重渲染整页）；触屏与窄屏隐藏 */
```
