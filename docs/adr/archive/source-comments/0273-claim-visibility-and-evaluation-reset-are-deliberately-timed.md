---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0273-claim-visibility-and-evaluation-reset-are-deliberately-timed.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c2343a4c3fa9ecb018a1907046fbca85fa084156dd04e55117abaa125ac0d890
---

# Frontend ADR-0273: Claim visibility and evaluation reset are deliberately timed

## Context

The viewer must see claimed training cells, and old scores must disappear before the next evaluation.

## Decision

Keep the tick strip visible until claims land, and reset evaluation progress at training start so old scores collapse before new ones appear.

## Consequences

The mechanism is understandable and scores do not jump between cycles.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/render.ts:275`, `src/components/closedLoop/render.ts:283`

```text
// 轮次条在三个数落地后才淡出，让「被认领的三格」看得见。
// 评测进度在「训练开始」处复位：上一轮的分数先收进卡里，等下一轮评测再跳出来。
```
