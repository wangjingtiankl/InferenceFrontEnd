---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0394-landing-comparison-and-calculator-share-one-pricing-model.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7ce5dd5650f83f9d8f8dc4de2c8cc231a7995feaf6b0c684018fb0a6c83f9a7e
---

# Frontend ADR-0394: Landing comparison and calculator share one pricing model

## Context

compare.tsx consumes the same monthly comparison model and round semantics as the pricing calculator.

## Decision

Colocate the two operations with their definitions and delegate calculations to the shared monthlyComparison function. Never copy formulas into the comparison component.

## Consequences

Changing rates, rounding, or pricing rules cannot make the two public surfaces disagree.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/compare.tsx:15`, `src/pages/landing/compare.tsx:16`, `src/pages/landing/compare.tsx:17`, `src/pages/landing/compare.tsx:32`, `src/pages/landing/compare.tsx:33`, `src/pages/landing/compare.tsx:34`, `src/pages/landing/compare.tsx:35`, `src/pages/landing/compare.tsx:68`, `src/pages/landing/compare.tsx:69`, `src/pages/landing/compare.tsx:70`

```text
// 算账盒整体落在这里（07 §8 覆盖旧块表两格）：对照与它的钱在同一块，读者不用跨屏
// 合成。盒子与 /calculator 的价格面同形是有意的 —— 两块读同一份包价数据，构造上
// 不可能分叉，**下一个 session 看到「重复」不许删一处**。
// 算账盒的示例账 —— 与 /calculator 用的是同一个负载，派生走同一个
// monthlyComparison（公式不在这里重落一次）。**框定它的是一个声明的负载**：公开面
// 不再让读者选机器（档位 / 卡数 / 卡型全部退役，ADR-0052 §公开面），读者只声明
// 「这个规模的模型、这个上下文、这个并发」。窗口固定「月」，与 ratioNote 同口径。
// 「省麻烦」的可验证形式：自建那笔现金里，真正是**人的时间**的部分。口径与百分比
// 由计算层一处算出（`SelfHostEstimate.opsCny` / `.opsSharePct`），本页只读不算
// —— 算账公开面的纪律是「只派生、不重落公式」，同一个数不能在页面上出现两份算法。
```
