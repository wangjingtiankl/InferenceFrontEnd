---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0275: Numeric readout layout reserves physical card boundaries

## Context

Localized number strings can grow beyond original widths.

## Decision

Keep the training row left of the X-ray slot and the deployment row inside the right margin while distributing measured widths.

## Consequences

Numbers remain readable without colliding with adjacent mechanisms.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/render.ts:541`, `src/components/closedLoop/render.ts:543`

```text
// 训练卡「上一轮线上」：右边界不能到 178 —— 那是 X 光槽的位置。
// 部署卡「线上只留」：卡右边缘 496，留 6 个单位的余量。
```
