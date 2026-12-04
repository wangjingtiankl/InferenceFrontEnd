---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0416-public-pricing-visual-layout-keeps-model-groups-and-notes-scannable.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bcfcf43ff134ffe751e4030985af40ef53d962ebdda201d283bfc9be7ba93654
---

# Frontend ADR-0416: Public pricing visual layout keeps model groups and notes scannable

## Context

pricing.tsx arranges tier controls, model cards, explanatory notes, and the model-count menu.

## Decision

Use a consistent group grid and compact note/menu treatment so related prices stay together and secondary controls do not compete with the offer.

## Consequences

The dense public rate card remains readable on desktop and mobile.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/pricing.tsx:165`, `src/pages/landing/pricing.tsx:258`, `src/pages/landing/pricing.tsx:265`

```text
/* 价目 — 数字是这一块的主角：价格比规格大一号、等宽对齐成一列，标签退到次级
          灰。行间一条发丝线，不画竖线（竖线是电子表格的记号）；规格与价之间用引导点
          连成一行 —— 目录式的读法，读者扫到哪一档都能顺着点到价。 */
/* 块 04 的版面 = 左「包时（带价）」右「按次（带形态）」两栏。价目卡按内容
            定宽，不跟整列（848）走：5 行价目摊在 800 宽的卡里，规格与价之间要拉
            600px 的引导点，那一带只剩空白；收窄之后引导点是一条短连线，价目读起来
            才是一张菜单而不是一张表。**空出来的两侧由按次两卡补上** —— 价目卡
            独占一列，两边不再空着，两种买法也一眼分得开（块 02 的两行卡阵是同一种
            排法）。 */
/* 价目表 — 行 = 规格区间（相邻同价档合并，`publicSizeIntervals`），时长档由
              读者自己选。卡是一个**价目菜单**：上头是时长档切换，中间是价目行（引导点
              把规格与价连成一行），底下一条发丝线是三条口径。口径是「这些价怎么读」的
              限定，不是与价并列的第二组信息，所以贴在卡底而不是浮在价目旁边。 */
```
