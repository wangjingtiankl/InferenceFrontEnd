---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0082-stream-ambience-geometry-across-narrow-screens.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 572b8cae7e2a5fa0769a3aa92642c3e29f1cd1a62c66563edd42d52fb900bb86
---

# Frontend ADR-0082: Stream ambience geometry across narrow screens

## Context

A fixed comet becomes a solid bar on mobile, and short travel makes it appear/disappear mid-screen.

## Decision

Scale width with viewport, reserve travel for the full comet/head, and use measured vertical bands per breakpoint.

## Consequences

Width, breakpoint and travel changes require rechecking entry/exit continuity.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/styles/late.css:127`, `src/styles/late.css:130`, `src/styles/late.css:135`

```text
/* 窄屏彗星占了半屏宽：200px 定宽在 390px 视口就是一条实心色条，不是 streak。
   跟着视口收（30vw），小屏保持「一道细痕」的观感；不透明度同档下调。 */
/* 起止预留彗星全长(≤200px)+头部圆点(≈24px)：保证从屏外飞入/飞出，不做半程瞬移 */
/* 纵向位置按断点三档（值来自 StreamAmbience.tsx 的实测分带，附实测区间） */
```
