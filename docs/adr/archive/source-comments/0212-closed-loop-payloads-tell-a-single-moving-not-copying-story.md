---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0212-closed-loop-payloads-tell-a-single-moving-not-copying-story.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a78cf2590eaae6d21ad8b3b954f2ff0f255b780afb6e6ee97f566170ec028a62
---

# Frontend ADR-0212: Closed-loop payloads tell a single moving-not-copying story

## Context

The package changes payload by phase and the three deployment numbers later return to training.

## Decision

Show only one payload at a time. Treat the three numbers as moving back to training, so the deployment group leaves together.

## Consequences

The visual narrative remains legible and preserves the intended data-reuse semantics.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ClosedLoopFigure.tsx:234`, `src/components/ClosedLoopFigure.tsx:394`

```text
/* ═══════ 版本包（主层，被芯片盖住） ═══════
            包里装的东西跟着阶段换：训练带数据集 → 评测比 v1/v2 → 部署变成节点。
            三个载荷都照着对应卡片的图形画，同一套图形语言。
            同一时刻只留一个载荷 —— 三个叠在一起会糊成一团。 */
/* 部署机上「线上只留 3 个数」的一次完整演出：
                 三个数逐个亮起 → 票起飞时被带走 → 卡片退回空态。
                 数字是搬家不是复制，所以这一组整体退场。 */
```
