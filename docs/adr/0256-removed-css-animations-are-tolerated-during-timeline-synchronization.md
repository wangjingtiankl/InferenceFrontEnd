---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0256: Removed CSS animations are tolerated during timeline synchronization

## Context

A CSS animation can be removed between enumeration and currentTime assignment.

## Decision

Catch the invalid-state case and continue synchronizing remaining animations.

## Consequences

A removed decorative animation cannot abort the main render loop.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/engine.ts:297`

```text
/* 动画已被移除 —— 忽略 */
```
