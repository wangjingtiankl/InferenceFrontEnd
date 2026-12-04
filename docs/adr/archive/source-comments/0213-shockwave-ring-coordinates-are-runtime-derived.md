---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0213-shockwave-ring-coordinates-are-runtime-derived.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f29a3db4d20c5e1027e0f69076cb3374c7aed05018791b114c759c196e93f25c
---

# Frontend ADR-0213: Shockwave ring coordinates are runtime-derived

## Context

The SVG needs static first-frame attributes even though ring centers are calculated by the engine.

## Decision

Treat JSX cx/cy values as placeholders; the renderer positions each ring at the package entry point of its segment.

## Consequences

First-frame markup remains valid while playback follows actual path geometry.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ClosedLoopFigure.tsx:465`

```text
/* ═══════ 冲击波环 ═══════
            环心由脚本按「包进入该段的位置」设置（见 render.ts 的 ring），
            这里的 cx/cy 只是首帧占位，不是坐标真值。 */
```
