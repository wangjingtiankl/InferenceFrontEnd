---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0402: Landing hero crosshair uses direct DOM updates

## Context

hero.tsx tracks pointer movement to position a decorative crosshair.

## Decision

Update the decorative element through a ref during pointer events rather than React state, and remove listeners on cleanup.

## Consequences

Pointer movement does not cause component rerenders or retain stale listeners.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/hero.tsx:18`

```text
// hero 十字准星 — 引用直写，不走 state（mousemove 每帧触发，state 化会整页重渲染）
```
