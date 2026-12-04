---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0410-public-landing-prices-describe-workload-not-machine-inventory.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 717c5253ad033fd1a53157074197afe34c00152781eaad55b88fda9f4197d657
---

# Frontend ADR-0410: Public landing prices describe workload, not machine inventory

## Context

pricing.tsx obtains public tier and model pricing for the landing page.

## Decision

Describe prices through public workload and duration tiers, source them from the generated public rate card, and never expose GPU type/count as a pricing selector.

## Consequences

Public pages stay consistent with reserved/training/billing claim restrictions and backend-owned prices.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/pricing.tsx:3`, `src/pages/landing/pricing.tsx:4`, `src/pages/landing/pricing.tsx:5`, `src/pages/landing/pricing.tsx:7`, `src/pages/landing/pricing.tsx:8`, `src/pages/landing/pricing.tsx:9`, `src/pages/landing/pricing.tsx:10`

```text
// 行是**读者声明的负载**（规格区间），时长档由读者自己选；格子里是平台自己发布的
// 全含价。档位、卡数、卡型、费率一个都不出现 —— 机器对读者隐身（ADR-0052 §公开面）：
// 公开面能给的只是「你声明这个负载，起价是这个」，承诺由控制台的报价给。
// 取值规则：`publicSizeIntervals()`（读 `@/lib/publicRateCard` —— 后端生成的费率卡产物，
// 真源 `scripts/public-rate-card.ts`），显示走 `formatCnyWhole`（屏上自洽的那一支，
// 与 /calculator 共用同一取整口径）。页面上不再有手写价格文案 —— 改价只改后端费率卡
// 一处，落地页与 /calculator 读同一份数据，构造上不可能分叉。
```
