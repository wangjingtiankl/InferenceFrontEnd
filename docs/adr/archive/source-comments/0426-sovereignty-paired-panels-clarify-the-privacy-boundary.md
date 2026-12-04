---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0426-sovereignty-paired-panels-clarify-the-privacy-boundary.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ede9c721ff724b0dfbafaa3319187cf406cf56fabb24c8a73ffbf0620a4e9d12
---

# Frontend ADR-0426: Sovereignty paired panels clarify the privacy boundary

## Context

sovereignty.tsx contrasts platform responsibilities with customer responsibilities.

## Decision

Use paired panels to separate platform controls from customer-controlled data handling, and describe privacy as a bounded responsibility split rather than a blanket promise.

## Consequences

Readers can tell which protections are provided and which remain customer obligations.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/sovereignty.tsx:32`, `src/pages/landing/sovereignty.tsx:47`

```text
/* 两行一正一反 —— 同一件事的两面并排放，读者一眼看到「带得走的」与「没存过的」。 */
/* 条款三段 —— 「除了你自己，没人拿它去训练别人的模型」→ 零留存 → 只留计量与排障数字。
            2026-10-18 由旧「托管流量过我们的网 / 私有化不出你的边界 / 完全不经过
            我们的形态尚未提供」改判：那条免责以自贬收尾（读者读到的是我们缺一形态），
            「prompt 与补全」是协议词；旧首段的「公共模型」没有指称对象（共享目录随
            ADR-0046 退役），「互相隔离」是应有之物、不是卖点。首段只留买方真会问的
            那一条：我的数据会不会被拿去训练别人；**不得再加码成「没人知道」**——
            运维与排障路径上有人工访问，且那是第二段「不留存」管的事。零留存有据
            （后端 `architecture.md` §12 第 3 条 + `access-log.ts` 无请求体）。
            `whitespace-pre-line` 保三段换行，删的是形容词不是限定词（规则 4 + 规则 10）。
            私有化那条流量边界仍在块 05（`paths.comp1` 徽章 + `paths.b4`），本块不复述
            （规则 3）。 */
```
