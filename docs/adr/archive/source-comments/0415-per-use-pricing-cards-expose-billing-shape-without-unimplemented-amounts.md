---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0415-per-use-pricing-cards-expose-billing-shape-without-unimplemented-amounts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: cb8e069f0937c49341b4f65f5341afb4b59b767485d9c7821be84900f434e33e
---

# Frontend ADR-0415: Per-use pricing cards expose billing shape without unimplemented amounts

## Context

pricing.tsx includes per-use cards alongside subscription-style offers.

## Decision

Show verifiable billing fields and usage shape; omit amount claims that the generated rate card does not support.

## Consequences

The cards explain how billing works without publishing fabricated per-use prices.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/pricing.tsx:210`, `src/pages/landing/pricing.tsx:282`

```text
/** 按次的两张卡（训练 / 评测）—— 与包时卡同款卡面：大字号位给计费单位而非金额，
 *  条款行 `mt-auto` 钉到底部。spec 块填的是卡里剩下的空位，逐行都是控制台页面上
 *  已有的字段名（预估卡 `billing.estimate.*` 的输入项、评测详情与
 *  `billing.evalCharges.*` 的列）——按次给不出金额，给得出「填什么、看得到什么」。 */
/* 按次两卡 — ADR-0049 定的是形态，rate 与 floor 仍是待定决定，ADR-0050 的
              评测档位表今日按设计为空。所以卡上不给任何金额，只给形态与可核字段。
              「锁定报价、只为交付付费、包时端点内训练免计量」后端已定但 UI 未接，
              写上即虚假声称。lg 起竖排在右栏并跨两行（宽度与今天的并排版一致，412）；
              窄屏回落成一列，顺序仍是价目 → 按次 → 条款 → CTA。 */
```
