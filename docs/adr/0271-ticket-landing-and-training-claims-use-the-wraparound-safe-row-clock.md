---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0271: Ticket landing and training claims use the wraparound-safe row clock

## Context

Landing and claim events can occur on the far side of the seam.

## Decision

Calculate arrival wipes and claimed cells from rowSince rather than raw depT.

## Consequences

Numbers land and are claimed continuously across wraparound.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/render.ts:194`, `src/components/closedLoop/render.ts:251`

```text
// 三个数落进训练卡 —— 全部相对「行时钟」rowSince 算（跨圈尾也连续）。
// 训练机：12 格一格一格点亮 + 最后三格被三个数认领（认领用行时钟，跨圈尾连续）
```
