---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0269: Ticket fan spacing and orientation follow measured geometry

## Context

Three tickets separate from the package along the reflow path.

## Decision

Space the fan by ticket height, share the middle ticket tangent, and normalize rotation to keep ticket faces upright.

## Consequences

Tickets do not overlap through their width or appear upside down.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/render.ts:125`, `src/components/closedLoop/render.ts:168`, `src/components/closedLoop/render.ts:174`

```text
/** 票的扇形间距：判据是票高，不是票宽。 */
// 整组共用一个机头方向（中间那张票的切线），组内的错开量才是干净的「沿路 + 垂直扇」。
// 角度归一化到 -90..90，票面永远朝上。
```
