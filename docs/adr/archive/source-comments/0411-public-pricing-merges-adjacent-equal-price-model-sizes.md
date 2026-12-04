---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0411-public-pricing-merges-adjacent-equal-price-model-sizes.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9299aa5b73e3289f962024d5233c7d167888fe3004f4970e93d2c3bf5d8d3a60
---

# Frontend ADR-0411: Public pricing merges adjacent equal-price model sizes

## Context

pricing.tsx renders model-size ranges from rate-card entries.

## Decision

Merge only adjacent sizes that share a price into an interval; preserve gaps and do not collapse differing prices.

## Consequences

The displayed range accurately summarizes the generated rate card without inventing intermediate prices.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/pricing.tsx:17`, `src/pages/landing/pricing.tsx:18`, `src/pages/landing/pricing.tsx:19`, `src/pages/landing/pricing.tsx:20`

```text
// **行是「规格区间」不是「每一档」**：阶梯上八档模型规模按价类发布，0.5B / 1B / 3B 落在
// 同一个价类，逐档列出来就是三行一模一样的数字（读者看到的是表格在重复自己）。
// `publicSizeIntervals()` 把相邻同价档并成一个区间，标签取区间上界（`≤3B`）——
// 区间内任何规格的公开价都等于这一行，所以这一行对区间内每一个规格都成立。
```
