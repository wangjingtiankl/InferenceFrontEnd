---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0265-time-and-arc-length-inversion-share-one-sampled-curve.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e1e9b39188d61f734c04e281cea04e0b5a7a9eb985986e89ea1b9407f27235d4
---

# Frontend ADR-0265: Time and arc-length inversion share one sampled curve

## Context

Live rendering maps time to distance while reduced rendering starts from a chosen distance.

## Decision

Use the same lookup table for both directions and keep inversion on the same timeline.

## Consequences

Static and animated frames land at identical positions and phases.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/geometry.ts:194`, `src/components/closedLoop/geometry.ts:221`

```text
/* 时间 → 弧长：查表反解，闭环严丝合缝 */
/** 反解：弧长位置 → 圈内的秒数（定格与实时必须落在同一条时间轴上） */
```
