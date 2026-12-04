---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0370-dashboard-balance-and-paid-consumption-use-different-denominators.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7ae1f8be9e9e0e9b80ca3f120046afc9f94693661f5c029062c2d7bb3cbbc1ff
---

# Frontend ADR-0370: Dashboard balance and paid consumption use different denominators

## Context

GlanceGrid derives consumption from credit ledger entries while the balance card reads the wallet balance endpoint.

## Decision

Exclude grant credits from the paid-credit denominator, subtract the current balance from paid credits, clamp at zero, and keep remaining balance visible before consumption. Do not equate grants or gross credits with paid spend.

## Consequences

Users see wallet balance and paid consumption separately, grants cannot inflate or distort paid-spend percentages, and negative wallet states do not produce negative usage.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/dashboard/GlanceGrid.test.tsx:7`, `src/pages/dashboard/GlanceGrid.test.tsx:8`, `src/pages/dashboard/GlanceGrid.test.tsx:9`, `src/pages/dashboard/GlanceGrid.test.tsx:10`, `src/pages/dashboard/GlanceGrid.test.tsx:90`, `src/pages/dashboard/GlanceGrid.test.tsx:113`

```text
// 守卫钉三件事：①「可用余额」那一行印的就是 balanceCents，且排在计量条之前；②带条的那
// 行标的是消耗（aria 的 now/max = 已消耗 / 累计充值），不再顶着余额的名字；③分母只算付费
// credit —— 赠款是 ADR-0037 决策 6 的另一本账，混进累计充值会让付费池分文未动时把条顶到
// 100%。
// 余额行排在条之前 —— 「先读到还剩多少」就是这张卡要修的那件事。
// 赠款混进分母的话：max=1,556,160、now=712,900 —— 付费池分文未动也能读出七成耗尽。
```

### `src/pages/dashboard/GlanceGrid.tsx:38`, `src/pages/dashboard/GlanceGrid.tsx:39`, `src/pages/dashboard/GlanceGrid.tsx:40`, `src/pages/dashboard/GlanceGrid.tsx:41`, `src/pages/dashboard/GlanceGrid.tsx:131`

```text
// 额度条：总额 = **付费** credit 分录之和，已消耗 = 总额 − 剩余。赠款是另一本账
// （ADR-0037 决策 6：`grantCents` 另行下发、先于付费池抵扣、不进 balanceCents），
// 所以 kind:'grant' 的 credit 行不能进这个分母 —— 否则付费池分文未动，条也能顶到
// 100%（gh #77）。余额自己是另一个数，单独一行渲染在条之前。
/* 剩余先读（gh #77）：这块此前只有消耗进度，屏幕上一个余额都读不到，
                      而「可用余额」与 /billing 的 `billing.wallet.balanceLabel` 同名同数
                      —— 一个数在两个页面上不该有两个名字。无 limit ⇒ 无条。 */
```
