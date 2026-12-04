---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0251-css-and-script-animation-durations-share-the-fourteen-second-loop.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5e38d316675ac6e588891c8fa68e70e5abe7bfe5b28a48298dce3d420227b21e
---

# Frontend ADR-0251: CSS and script animation durations share the fourteen-second loop

## Context

Track glow and gate-ring CSS animations must remain phase-aligned with JavaScript.

## Decision

Set CSS animation duration to the same 14-second period as the loop.

## Consequences

Wraparound does not introduce a visible phase jump.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/engine.ts:42`

```text
/** CSS 动画（轨道光晕 / 闸门环自转）跟脚本共用同一个时间轴。
 *  它们的 duration 恰好等于一圈（14s），所以 14 秒归零时相位连续、不跳变。 */
```
