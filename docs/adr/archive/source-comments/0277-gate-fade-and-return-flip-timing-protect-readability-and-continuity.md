---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0277-gate-fade-and-return-flip-timing-protect-readability-and-continuity.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3646dfcd0953155c7804e6937e368d740ed64c8aff4f4575b847e85805305ef1
---

# Frontend ADR-0277: Gate, fade, and return-flip timing protect readability and continuity

## Context

The gate used to leave a long empty run, the old row should remain during training attention, and the sign must reset before reentry.

## Decision

Move the gate to 0.32 of reflow, fade the old row during evaluation, and flip the sign back after landing but before package reentry.

## Consequences

Pacing stays dense, the prior result is not hidden early, and the loop does not hard-cut.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/timeline.ts:12`, `src/components/closedLoop/timeline.ts:48`, `src/components/closedLoop/timeline.ts:52`

```text
/** 闸门在回流段上的位置比例 —— 原来 0.52，闸门前的空跑有 2.45 秒 */
/* 淡出窗口在评测段：训练时观众正盯着训练卡看新的一轮，
     「上一轮线上」得留在那儿；等眼睛移到评测卡，它再悄悄退场。 */
/* 牌面翻回来：三个数落地之后翻回「整包带回」，
     落在训练口进包之前，接缝处不会硬切。 */
```
