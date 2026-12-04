---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0412-public-pricing-tier-selector-is-single-choice-and-accessible.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 08273992484756d104be1aeef45e51ab55d046ab1645b41f2c49baa1ca3fb8ab
---

# Frontend ADR-0412: Public pricing tier selector is single-choice and accessible

## Context

pricing.tsx switches duration tiers with a tab-like control and defaults to day pricing.

## Decision

Show one tier at a time, default to the lowest public starting tier without implying recommendation, and retain tablist keyboard and selected-state semantics.

## Consequences

Users are not shown contradictory bundles and can operate the selector with a keyboard or screen reader.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/pricing.tsx:12`, `src/pages/landing/pricing.tsx:13`, `src/pages/landing/pricing.tsx:14`, `src/pages/landing/pricing.tsx:15`, `src/pages/landing/pricing.tsx:62`, `src/pages/landing/pricing.tsx:71`

```text
// **一次只显示一个时长档**（2026-10-21 改判）：5×4 的矩阵把 20 个价格同时摊在屏上，
// 读者要自己在格子里找「我的规模落在哪一行、这个时长多少钱」；屏上数字是这一块被
// 抱怨过的地方。现在时长是读者点的一档（tablist），屏上只剩 5 个价格 —— 一列规格、
// 一列价格，四个时长一个都不丢。
/**
 * 价目表的默认时长档 —— **包天**。
 *
 * 公开价是起价，四档里包天是最低的一档，所以默认态是最低的那一档：它不给任何更长
 * 承诺的暗示，也不标「推荐」（时长由读者自选，表是输出不是建议项）。四档一样可达，
 * 换个默认档只是改这一行。
 */
/**
 * 价目表 —— 规格区间 × 时长档，**一次只显示一个时长档**。
 *
 * 读者先选时长（tablist），再读自己的规模落在哪一行：屏上 5 个价格，一列规格、
 * 一列价格。四个时长一个都不丢，只是同一时刻只摊开一档 —— 5×4 矩阵一次摊 20 个
 * 价格，读者要在格子里自己找「我的规模落在哪一行、这个时长多少钱」。
 *
 * 一行 = 一个规格区间（相邻同价档合并，标签取上界）：区间内任何规格的公开价都等于
 * 这一行，所以这一行对区间内每一个规格都成立。
 *
 * 时长档是 tablist（不是四个 radio）：切换的是「下面这份价目在看哪一档」，面板随
 * 选中档变。键盘按左右/上下换档、Home/End 到头尾，焦点跟着选中态走。
 */
```
