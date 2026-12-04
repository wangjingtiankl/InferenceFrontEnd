---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0123-reduced-motion-count-up-animation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3ad1c35bec3cb14e41eb34782f2af32e0ac33c0c7dfd3bcdcbf36c1b24a7416b
---

# Frontend ADR-0123: Reduced-motion count-up animation

## Context

Animated counters must settle on changing data without running perpetual animation frames or ignoring reduced-motion preferences.

## Decision

Tween from the current displayed value only when the target changes, round the returned display value, stop at steady state, and bypass animation entirely for reduced motion.

## Consequences

Counters remain continuous across updates, stable views cost no animation work, and accessibility preferences produce the target immediately.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/use-count-up.ts:4`, `src/lib/use-count-up.ts:18`, `src/lib/use-count-up.ts:19`

```text
/**
 * 数字滚动 — 目标首次到达或变化时，从当前显示值缓动到目标（easeOutCubic）。
 * 返回取整后的显示值；reduced-motion 直接返回目标值。
 * 只在数据到达/变化后运行 DURATION_MS 毫秒的 rAF，稳态零开销；
 * 调用方把返回值喂进 formatCount/fmtCny 后再进 t() 插值。
 */
// Reduced motion never tweens: the target IS the display value, so there
// is nothing to schedule and nothing to set.
```
