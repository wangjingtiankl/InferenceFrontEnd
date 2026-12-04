---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0270-package-compression-and-number-movement-preserve-the-narrative.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2b053e2211c1a0dcb1306feae4845e986d430d94db6b0bd0c11c75e928791171
---

# Frontend ADR-0270: Package compression and number movement preserve the narrative

## Context

The package becomes a mint ticket at the gate, and three online numbers are carried back to training.

## Decision

Use a bounded compression window that returns to full scale at training, reveal the numbers after deployment, and fade the group as tickets take them away.

## Consequences

The animation communicates transformation and reuse rather than duplication.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/render.ts:145`, `src/components/closedLoop/render.ts:311`, `src/components/closedLoop/render.ts:318`

```text
// 压实是一个「窗口」：过闸时缩到 0.35（34×22 → 12×8.8），到训练口进包时涨回 1。
// 线上三个数：部署完成后逐个亮起 —— 「只留三个数」第一次被看见
// 三个数被票带走的时候，卡上这一组一起退场 —— 数字是搬家不是复制。
```
