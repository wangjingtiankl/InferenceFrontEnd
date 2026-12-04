---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0264-velocity-transitions-converge-and-short-segments-interpolate-linearly.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 148ba65fa2c011c5b10942ea69885b62579d5539c7e3854ba9a1831636bcaf42
---

# Frontend ADR-0264: Velocity transitions converge and short segments interpolate linearly

## Context

The speed profile is piecewise, but discontinuities would appear as visible jumps.

## Decision

Make both sides of each boundary equal the midpoint speed; interpolate linearly where transition windows overlap on short segments.

## Consequences

The package does not visibly accelerate or decelerate in discrete steps.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/geometry.ts:113`, `src/components/closedLoop/geometry.ts:137`

```text
/* 速度剖面：段内是平台，段边界用 smoothstep 过渡。
     边界两侧必须收敛到同一个值，否则会出现速度台阶：
     进入段 prev → mid，离开段 mid → next，边界上两侧都等于 mid。 */
// 短段：两个过渡窗重叠 —— 直接线性插值穿过去
```
