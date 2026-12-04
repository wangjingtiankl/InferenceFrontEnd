---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0263-phase-and-window-math-wrap-across-the-loop-seam.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: cffaf1ff6f6756c706b2f093977a1188f8652926ef1271eb2f7b5af9411cab5c
---

# Frontend ADR-0263: Phase and window math wrap across the loop seam

## Context

Deployment straddles the seam, and phase values must retain the previous result until their next start.

## Decision

Use wraparound arithmetic for phaseT and winBox rather than ordinary bounded division.

## Consequences

Cards and events remain continuous instead of resetting at zero.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/geometry.ts:44`, `src/components/closedLoop/geometry.ts:52`

```text
/** 区间进度：区间内 0→1，区间外保持 1（上一轮的结果留在那儿），
 *  到区间起点重新开始。起点轮转以后训练段不再在 0，
 *  普通的 (t-a)/L 会在接缝上清零。 */
/** 窗口求值：窗口可以跨过圈首接缝。
 *  圈首挪到回流段以后，部署段正好压在接缝上，
 *  「部署卡亮着」这件事必须跨圈连续，不能按普通区间算。 */
```
