---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0413-public-pricing-assumptions-and-edition-claims-stay-explicit.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 176d79701395f973d53dbe3fa75f260e9289c9e93af235012a1854bc848560c8
---

# Frontend ADR-0413: Public pricing assumptions and edition claims stay explicit

## Context

pricing.tsx explains workload assumptions, public edition, and starting-price scope.

## Decision

Tie every displayed price to its declared workload and edition, keep the default workload consistent with comparison, and label starting-price claims as starting points rather than universal totals.

## Consequences

Visitors can compare like-for-like offers and are not led to apply the lowest price to every workload.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/pricing.tsx:22`, `src/pages/landing/pricing.tsx:23`, `src/pages/landing/pricing.tsx:24`, `src/pages/landing/pricing.tsx:25`, `src/pages/landing/pricing.tsx:26`, `src/pages/landing/pricing.tsx:27`, `src/pages/landing/pricing.tsx:90`, `src/pages/landing/pricing.tsx:91`, `src/pages/landing/pricing.tsx:111`, `src/pages/landing/pricing.tsx:121`, `src/pages/landing/pricing.tsx:122`, `src/pages/landing/pricing.tsx:135`

```text
// 表里的价有一个明写的假设：上下文 32K、并发 8（`PUBLIC_TABLE_ASSUMPTION`）。
// 读者换一个上下文或并发，进 /calculator 算 —— 那一页与本页同源同算式。
// **这条假设写在表头**（价目行之上，`TierPriceList`）：读者自上而下读，先看见数再读
// 口径就晚了。首屏那个起价（`publicStartingPrices()`，全体价类的最小值）与表里这一列
// 不是同一点 —— 首屏按最轻负载算，表里按 32K/8 算，读者并读时会当成一个矛盾
// （gh #63 第 2 问，2026-10-25 决定：首屏保留全卡最小，表头写清口径）。
// 首屏那个起价买的是哪个声明负载 —— 表头的口径句把它点名（gh #72），数字从费率卡
// 现算，不在这里写死。
/* 假设负载写在**表头**（价目行之上）：读者是自上而下读的 —— 先看见数再读口径，
          「≤13B 那一行」已经被当成了「任何上下文的价」，再补一句就晚了。2026-10-25
          决定（gh #63 第 2 问）：首屏保留全卡最小（¥112），表头把两处口径写清 ——
          表里这一列按 32K 上下文 / 8 并发算，首屏那个数按最轻负载算，两者不是同一点。
          起价那个点再由 `publicStartingWorkload()` 点名到三个数（gh #72）——「最轻」
          如果不可报，读者就没法把 ¥112 和这一行对上。 */
// 「最轻的负载」必须点名到可报价的三个数，否则首屏的 ¥112 与这一行的
// ¥225 看起来是两个矛盾的价（gh #72：读者找不到哪条配置买得到 ¥112）。
/* 这一代价格是哪天发布的（生成物自带，内容不变则日期不变）—— 读者看到的是
          缓存里的那一代页面，没有这个日期就分不出自己看的是不是现价（gh #63-③）。 */
```
