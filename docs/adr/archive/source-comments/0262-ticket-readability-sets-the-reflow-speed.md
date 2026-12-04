---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0262-ticket-readability-sets-the-reflow-speed.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 82687795bed0ab00aae3a9891721f6f66e073bfaa3c5b1694b1f17e74f62eec3
---

# Frontend ADR-0262: Ticket readability sets the reflow speed

## Context

The deployment-to-training segment carries three tickets with very small text.

## Decision

Use a 62 units/second plateau rather than the old 128.6 so labels have time to be read.

## Consequences

Reflow remains legible at the cost of a deliberately slower segment.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/geometry.ts:23`

```text
/** 各段平台速度（单位/秒）：芯内慢、芯外快。
 *  E 段（部署→训练）要飞三张小票，票上的字很小 —— 原来 128.6 u/s 两秒就飞完，
 *  字根本看不清；压到 62，给字留出读的时间。 */
```
