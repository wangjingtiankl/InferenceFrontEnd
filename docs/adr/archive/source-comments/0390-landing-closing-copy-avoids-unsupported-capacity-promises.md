---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0390-landing-closing-copy-avoids-unsupported-capacity-promises.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: afc071a636e9c4ad44554ec99ea9dbc6cc89367dcb5c5fe09a52656b31478725
---

# Frontend ADR-0390: Landing closing copy avoids unsupported capacity promises

## Context

closing.tsx contains the final conversion copy for reserved GPU access.

## Decision

Promise procurement and reserved access without saying idle reserved capacity is free, and keep claims within the published reserved-deployment contract.

## Consequences

The CTA stays persuasive without misrepresenting pricing or reserved-capacity economics.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/closing.tsx:10`, `src/pages/landing/closing.tsx:11`, `src/pages/landing/closing.tsx:12`, `src/pages/landing/closing.tsx:13`, `src/pages/landing/closing.tsx:14`, `src/pages/landing/closing.tsx:15`, `src/pages/landing/closing.tsx:16`, `src/pages/landing/closing.tsx:17`

```text
// 三行「不…」是复述，不是新主张 —— 证据都在 01–04 里（§1 规则 2 在复述位免举证，
// 规则 3 限制同一主张的次数，这三句各自对应一个不同的、已证过的主张）：
//   「不用配环境」   = 02 的导入→检测选型→部署调用（贴一个链接，训练、部署、调用都在你自己的控制台里）
//   「不猜卡多大」   = 02 第二步「认出要多大的卡」
//   「不自己盯账单」 = 03 的 compare.self「盯账单…全自管」
// ⚠ 收尾块**不许**出现「停着的卡不花钱」及任何同族说法：「缩容到零 ¥0」口号系 2026-10-03
// 整体退役（landing-copy.md §2），包期价里闲置那天照付（04 的 tableNote）。「盯账单」说的是
// 盯着看花在哪，与闲置计费无关，两者别混。
```
