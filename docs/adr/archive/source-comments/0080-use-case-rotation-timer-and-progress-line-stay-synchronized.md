---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0080-use-case-rotation-timer-and-progress-line-stay-synchronized.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e54bc348dd4503d383bd53db7bd5acdb7907937d1a834ca736dfd30da22ee55d
---

# Frontend ADR-0080: Use-case rotation timer and progress line stay synchronized

## Context

CSS progress and JS rotation must pause/restart together on hover, focus, offscreen and reduced motion.

## Decision

Keep the 9s literal synchronized with UC_ROTATE_MS, remount on item change, pause both together, and omit the line for reduced motion.

## Consequences

Rotation changes require CSS and component edits; treating it as a generic token would hide the cross-file contract.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/styles/late.css:96`

```text
/* 用例目录（#proof）自动轮替进度线 — 与 JS 计时器同周期（UC_ROTATE_MS）线性充满当前
   目录项；切项时组件以 key 重挂重启，悬停/聚焦/离屏时由组件加 animation-play-state:paused
   与计时器同停。reduced-motion 下组件不渲染此线，此处再兜底一档。
   9s 留字面量：它与 UseCaseDirectory.tsx 的 UC_ROTATE_MS(9000) 是同一个数、必须两处同改
   （docs/landing-copy.md §4），不是可调的设计档位，故不进 token。 */
```
