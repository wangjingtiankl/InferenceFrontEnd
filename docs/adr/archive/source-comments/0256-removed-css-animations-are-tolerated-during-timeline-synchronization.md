---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0256-removed-css-animations-are-tolerated-during-timeline-synchronization.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5cac7d5f694cf8c1389addf31f7646f9b59b50d2b3fded8dc1f154c2013a6fb1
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
