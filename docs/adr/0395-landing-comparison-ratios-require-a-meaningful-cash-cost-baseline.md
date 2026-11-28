---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0395: Landing comparison ratios require a meaningful cash-cost baseline

## Context

compare.tsx decides when to display savings ratios against self-hosting.

## Decision

Show ratio claims only when self-host monthly cash cost is at least the comparable monthly package price; omit a ratio otherwise.

## Consequences

Degenerate denominators and misleading above-cost ratios are suppressed.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/compare.tsx:19`, `src/pages/landing/compare.tsx:20`, `src/pages/landing/compare.tsx:21`, `src/pages/landing/compare.tsx:115`

```text
// ⚠ 倍数句（`calculator.ratioNote`）是有条件的：只在自建现金合计 ≥ 同一负载的包月
// 发布价时出现，判定绑当前输入的月租；破线格子上不出现，也不代之以任何反向陈述。
// 破线所需月租不印在页面上——读者用屏上的数自己算得出。六项明细永远在 /calculator。
/* 倍数句有条件：ratio === null（自建现金 < 同容量包月价）时不渲染，
                      也不代之以任何反向陈述。条件与算账器同一处判。 */
```
