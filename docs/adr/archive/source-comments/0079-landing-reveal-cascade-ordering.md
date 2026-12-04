---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0079-landing-reveal-cascade-ordering.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e9a542fed92a2aaa11cdcfd77086b3be67461ba35b8d7b8d102f5c066c350d4f
---

# Frontend ADR-0079: Landing reveal cascade ordering

## Context

Headers, sheen, grids and hero blocks share a timeline but need distinct delays; the sixth hero block previously entered with the first badge.

## Decision

Share observer state where appropriate, separate grid/header delays, explicitly delay child six, and use fallback ordering for later blocks.

## Consequences

New children must not enter out of order; duration/delay changes require checking the whole sequence.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/styles/late.css:56`, `src/styles/late.css:69`, `src/styles/late.css:89`, `src/styles/late.css:92`

```text
/* 章节头徽标高光 — 随入场 reveal 一次性扫过（0.55s 延迟跟随徽标上浮），不再常驻循环 */
/* 格子群滚动进场 — RevealGrid 容器与章节头共用 IO 一次性 .landing-head-in；
   覆盖 .landing-head-in 通用三档延迟（那是章节头 眉/题/副 的），网格按每格 70ms 步进 */
/* 第六块（起价行）原先漏了延迟，于是和第 1 块徽标同刻进场、五级级联的最后一砖
   跳了队 —— 静帧看不出，只有时间轴能测到（实测 child1 与 child6 同为 359ms）。 */
/* 兜底：徽章/题/副题/CTA/咨询链/起价行之后再加的任何块都不许再插队 */
```
