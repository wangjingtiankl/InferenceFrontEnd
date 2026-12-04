---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0249-closed-loop-scene-copy-is-injected-and-flow-light-period-is-path-derived.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b8c2bdda57d043fc5cc5478db329060c7e2d1a00c37876180451d7617c72f7ea
---

# Frontend ADR-0249: Closed-loop scene copy is injected and flow-light period is path-derived

## Context

The SVG shares one scene across locales, and directional light must repeat evenly around the loop.

## Decision

Inject runtime copy through i18n and derive the flow-light dash period as one quarter of total arc length.

## Consequences

No Chinese copy is hard-coded, and light cadence remains consistent if geometry changes.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/dom.ts:161`, `src/components/closedLoop/dom.ts:184`

```text
/** 脚本要写进画面的文案 —— 全部由 i18n 注入，SVG 里不写死中文。 */
/** 流向光的虚线周期 = 一圈弧长 / 4 */
```
