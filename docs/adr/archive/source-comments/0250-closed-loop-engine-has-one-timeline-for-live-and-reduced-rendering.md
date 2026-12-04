---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0250-closed-loop-engine-has-one-timeline-for-live-and-reduced-rendering.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 771aaa27e06d1027bd697d69baebbac5a0f0b3e351517a78ea2a68507fd44497
---

# Frontend ADR-0250: Closed-loop engine has one timeline for live and reduced rendering

## Context

The animation maps seconds to arc length through a sampled speed profile and must freeze on the same curve.

## Decision

Keep one timeline and express colors as CSS-variable references for class-driven theme changes.

## Consequences

Live playback and static reduced-motion frames cannot disagree, and themes remain CSS-owned.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/engine.ts:6`, `src/components/closedLoop/engine.ts:7`, `src/components/closedLoop/engine.ts:9`, `src/components/closedLoop/engine.ts:10`

```text
// 时间轴只有一条：秒 → 弧长（速度剖面查表反解）→ 画面。
// 定格与实时走的是同一条曲线，所以「定格」和「正在播」永远对得上。
// 主题不在这里处理：颜色全部写成引用 CSS 变量的表达式，
// 换肤时由 CSS 自己重新解析（落地页的主题是 class 驱动的）。
```
