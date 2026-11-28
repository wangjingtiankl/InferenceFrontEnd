---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0209: Auth lifecycle demo is a deliberate subset with a reduced-motion endpoint

## Context

The auth shell animates a representative deployment lifecycle rather than the full wire-state enum.

## Decision

Use canonical state names but omit failed for this demo. Animate the fill with scaleX and freeze on ready for reduced motion.

## Consequences

The illustration stays consistent with deployment vocabulary without becoming a status authority or running timers for reduced-motion users.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/AuthSplitLayout.tsx:9`, `src/components/AuthSplitLayout.tsx:101`

```text
// 部署生命周期演示环 — 状态名与 src/lib/states.ts 一致（不含 failed）
/** LifecycleStrip — 部署状态机推进演示：creating → ready → idle → scaled_to_zero → cold_starting → ready 循环。
 *  fill 用 scaleX transform（不碰布局）；reduce-motion 定格在 ready。 */
```
