---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0276-closed-loop-timeline-is-a-single-director-table-with-two-explicit-clocks.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e407bdb15e19df1ece77e3406a4b802105dcff716501af5b87fc135dd5c225d7
---

# Frontend ADR-0276: Closed-loop timeline is a single director table with two explicit clocks

## Context

Playback needs both arc-length position and deployment-relative event time.

## Decision

Keep rhythm in buildTimeline, define gn and depT separately, attach the post-deployment reveal to depT, and retain gn for geometry.

## Consequences

Timing changes have one owner and the seam is not a set of special cases.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/timeline.ts:1`, `src/components/closedLoop/timeline.ts:3`, `src/components/closedLoop/timeline.ts:4`, `src/components/closedLoop/timeline.ts:5`, `src/components/closedLoop/timeline.ts:6`, `src/components/closedLoop/timeline.ts:7`, `src/components/closedLoop/timeline.ts:8`

```text
// 导演表 —— 回路里每一个事件的时间点都在这里，改节奏只改这张表。
// 两只钟，别混用：
//   gn   = 回路弧长位置（0 = 部署机出口 = 圈首接缝）
//   depT = 「距部署开始多久」，0 = 包进部署机的那一刻，一圈走 0→1
// 圈首接缝正好落在部署段末尾。把「部署卡三个数亮起 → 闸门翻牌 →
// 三张票飞回训练卡 → 落地」这一整段挂在 depT 上，它就是一条直线，不用跨圈算；
// 几何查询（弧长 g / 采样 sample）仍然用 gn。
```
