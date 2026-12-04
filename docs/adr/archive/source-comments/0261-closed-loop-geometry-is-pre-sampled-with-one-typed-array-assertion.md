---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0261-closed-loop-geometry-is-pre-sampled-with-one-typed-array-assertion.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4a84e519bfea0f915c30f7e5d406e0e1c92f0275ff1b5918563ccf2c9b4b9668
---

# Frontend ADR-0261: Closed-loop geometry is pre-sampled with one typed-array assertion

## Context

Per-frame path queries are expensive, and noUncheckedIndexedAccess widens typed-array indexes.

## Decision

Measure hidden paths once, pre-sample the table, avoid runtime getPointAtLength, and centralize the safe index assertion in num().

## Consequences

Playback stays cheap and sampling code is not flooded with fallback operators.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/geometry.ts:8`, `src/components/closedLoop/geometry.ts:82`, `src/components/closedLoop/geometry.ts:85`

```text
// DOM 只出现在两处：隐藏路径元素（量长度）、采样表（建一次，之后零查询）。
/** 每段预采样点数 —— 建表一次，运行时零 getPointAtLength */
/** TypedArray 的下标在 noUncheckedIndexedAccess 下是 number | undefined，
 *  但这里的下标都在表内 —— 断言一次，别让一堆 ?? 0 淹没采样代码。 */
```
