---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0268-flow-light-cadence-is-derived-from-path-length.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 74a1f55c572538152db26cfbc68deba61e0b149a3a0e2945781081300818c2a9
---

# Frontend ADR-0268: Flow-light cadence is derived from path length

## Context

Directional light grows from the package and repeats four times per loop.

## Decision

Offset the dash pattern by wrapped arc length and use one quarter of total length as its period.

## Consequences

Light stays attached to package motion and remains consistent after geometry changes.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/render.ts:91`

```text
// 流向光：光从包里长出来，往前跑 22 个单位（周期 = 一圈弧长 / 4）。
```
