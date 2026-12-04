---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0091-table-rows-avoid-cross-browser-transforms.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5ef152e220c49c916dd0120901bb3cf26f4f6fca9c6f1aea0714f2b38f995735
---

# Frontend ADR-0091: Table rows avoid cross-browser transforms

## Context

Transforms on tr are unreliable in Safari and can be ignored or mispositioned.

## Decision

Animate table rows with opacity-only stagger aligned to list-motion delays.

## Consequences

Tables retain reliable entrance motion; transforms would reintroduce Safari defects.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/styles/motion.css:38`

```text
/* 表格行入场 — opacity-only：<tr> 上 transform 跨浏览器不稳（Safari 忽略/错位），
   表格用这组纯透明度阶梯；delay 档位与 motion-list 一致 */
```
