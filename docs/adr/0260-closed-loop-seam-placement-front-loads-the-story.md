---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0260: Closed-loop seam placement front-loads the story

## Context

Arc-length zero is the deployment exit, so the first part of the loop can carry the key reveal.

## Decision

Place the gate flip and three-number return within roughly the first 15% of the loop.

## Consequences

Viewers see the central mechanism quickly instead of waiting through most of the cycle.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/geometry.ts:3`, `src/components/closedLoop/geometry.ts:4`, `src/components/closedLoop/geometry.ts:5`

```text
// 弧长 0 = 部署机出口（圈首接缝落在「部署 → 回流」之间）：
// 剧情事件从部署开始往前走，闸门翻牌落在第 1.4 秒、三个数回到训练卡落在第 3.6 秒 ——
// 一圈的前 15% 就把题眼讲完，不用等到 83%。
```
