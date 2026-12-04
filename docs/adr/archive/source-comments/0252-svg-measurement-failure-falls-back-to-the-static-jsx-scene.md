---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0252-svg-measurement-failure-falls-back-to-the-static-jsx-scene.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a2d2cf7c3144cf69cae470773a093807dddcaef46239d5ad49b54db7da2d4dc0
---

# Frontend ADR-0252: SVG measurement failure falls back to the static JSX scene

## Context

jsdom and similar environments may not implement getTotalLength.

## Decision

Return an empty engine handle when path measurement is unavailable and leave static SVG intact.

## Consequences

The component remains renderable without inventing geometry.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/engine.ts:53`

```text
/** 画这条回路要量路径长度（getTotalLength）。jsdom 之类的环境没有这个 API，
 *  量不了就画不动 —— 那种环境下返回空句柄，SVG 保持 JSX 里的静态样子，不报错。 */
```
