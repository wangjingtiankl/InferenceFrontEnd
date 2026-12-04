---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0396-landing-comparison-examples-declare-workload-and-self-host-input.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2a0de47fb20c3e0a8dd38498f6b2895569f49485880816ab2a42f968212bed5f
---

# Frontend ADR-0396: Landing comparison examples declare workload and self-host input

## Context

compare.tsx defines the illustrative cloud-self workload and the self-host cost field.

## Decision

Use the published 13B, 8K-token, concurrency-8 workload as the comparison example, and model self-hosting as one monthly machine-cost number rather than machine selection.

## Consequences

Readers can reproduce the comparison and are not asked to infer GPU inventory or hidden cost components.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/compare.tsx:37`, `src/pages/landing/compare.tsx:38`, `src/pages/landing/compare.tsx:39`, `src/pages/landing/compare.tsx:41`, `src/pages/landing/compare.tsx:42`, `src/pages/landing/compare.tsx:43`, `src/pages/landing/compare.tsx:51`, `src/pages/landing/compare.tsx:52`

```text
// 负载取 13B · 8K · 8 并发：发布价目表里这一档**有价**（平台背得动这一档负载，
// ADR-0074），所以盒子里有平台这一侧的钱可对照；之前那个 7B 落在一个没有实测的
// 规格档上，盒子的价格行会整行消失。
// 自建侧同样不带机器形态（2026-10-24）：只有**一个数** —— 读者自己那套每月要花多少。
// 这里的 3,000 是一个示例账的设备月成本（一个可复算的示例值，口径见
// docs/landing-calculator.md §2），读者在 /calculator 里换成自己的数。
// 一条横带。oursIndex=1：自己搭一套在前、Togence 在后（MaaS 列已删，索引不再写死
// 「第 3 格」——渲染器由调用方给 oursIndex）。
```
