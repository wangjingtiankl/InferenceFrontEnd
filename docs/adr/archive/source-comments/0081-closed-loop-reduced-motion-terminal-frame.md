---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0081-closed-loop-reduced-motion-terminal-frame.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 10910dc9becb3748db26f3650a4fe6db1ee28ae779aeb89f6c203baa145c2b31
---

# Frontend ADR-0081: Closed-loop reduced-motion terminal frame

## Context

The engine draws a static final frame under reduced motion while CSS owns one looping gate.

## Decision

Let the script render the terminal frame and disable the remaining CSS loop.

## Consequences

The static scene stays complete without a spinning gate; engine and CSS behavior must be checked together.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/styles/late.css:115`

```text
/* 闭环动画的静止终态由脚本给（engine 收到 reducedMotion 就画一帧定格的画面），
     这里只收掉 CSS 里唯一的循环动画 —— 闸门环自转。 */
```
