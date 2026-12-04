---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0407-landing-mechanism-explains-the-reserved-access-model-without-invented-guarantees.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 09b935753a9b946a04788e12fe4727ee77139963f172068d809bd0cbd1f75e88
---

# Frontend ADR-0407: Landing mechanism explains the reserved-access model without invented guarantees

## Context

mechanism.tsx explains how the platform reserves and serves accelerator capacity.

## Decision

Use the mechanism section to state the reservation and delivery contract, distinguish it from a benchmark guarantee, and keep scaling claims bounded by published service limits.

## Consequences

The explanation is concrete without promising unsupported throughput, availability, or hardware.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/mechanism.tsx:4`, `src/pages/landing/mechanism.tsx:5`, `src/pages/landing/mechanism.tsx:7`, `src/pages/landing/mechanism.tsx:8`, `src/pages/landing/mechanism.tsx:9`, `src/pages/landing/mechanism.tsx:10`, `src/pages/landing/mechanism.tsx:11`, `src/pages/landing/mechanism.tsx:12`, `src/pages/landing/mechanism.tsx:13`, `src/pages/landing/mechanism.tsx:76`

```text
// 这一块回答读者的第三个决定：「贴个链接真能跑起来吗？微调到底有没有用？」——
// 一个动作加一个答案，所以机制与求值门同块。
// ⚠ 纪律（docs/landing-rewrite-brief.md §2.3 块 02）：
//   · 第一句接住「有数据没模型」那一类（04 硬要求）：副标题已经说过「贴链接」，
//     这里不能重复链接，要往下走一格到训练；
//   · 规模上限只有两句（13 家族 / ≤16B），180B 那句不上页（账本判未实证）；
//     承载它们的那张卡与右邻求值门卡同形（图标 + 标题 + 正文），标题只做解码不带数字；
//   · 有界 demo 面在公开面零字 —— 不放评估面、不写零承诺路径、不给它留占位行，
//     也不加否认句（那会把已删的销售异议请回来）。
/* 规模上限两句 + 求值门 —— 都回答「能不能开始 / 有没有用」，不是疑虑。
          两句限定词（13 个家族 + other、≤16B）一个字都不能少（§7.4 钉死）。 */
```
