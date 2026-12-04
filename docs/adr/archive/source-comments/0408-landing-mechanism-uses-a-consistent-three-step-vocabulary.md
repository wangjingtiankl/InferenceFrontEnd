---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0408-landing-mechanism-uses-a-consistent-three-step-vocabulary.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ddc7b7445c8139134042ecb5daa923275b4fe5d02da937bb334e3bd7ed64e601
---

# Frontend ADR-0408: Landing mechanism uses a consistent three-step vocabulary

## Context

mechanism.tsx pairs numbered steps with use-case evidence.

## Decision

Keep step labels aligned with the actual reserve-to-serve flow and use existing customer scenarios rather than introducing unverified proof points.

## Consequences

Readers can map the mechanism to real workflows without contradictory terminology.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/mechanism.tsx:23`, `src/pages/landing/mechanism.tsx:24`, `src/pages/landing/mechanism.tsx:105`

```text
// 三步 — 流程词汇与控制台一致（导入 → 检测选型 → 部署调用）。第四步「训练与评测」
// 折进下面的求值门，不再单列一步。
/* 用例目录 — 块 02 的下半段，也是这一块现在的实证位（命令卡 2026-10-18 删除，
          理由见 docs/landing-copy.md 块 02 行）：六条都对应控制台既有流程，
          每条自带一对示例输入输出，是读者能在匿名态下读到的东西。 */
```
