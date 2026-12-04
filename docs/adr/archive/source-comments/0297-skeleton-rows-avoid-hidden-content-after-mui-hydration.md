---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0297-skeleton-rows-avoid-hidden-content-after-mui-hydration.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 145c583f9c0390e462dc050399a4ed3007192384f138b0818596b17eb5311cec
---

# Frontend ADR-0297: Skeleton rows avoid hidden content after MUI hydration

## Context

The initial skeleton render must not wait on MUI runtime generation.

## Decision

Keep the CSS module class on every skeleton row for immediate hidden styling.

## Consequences

There is no flash of raw placeholder text during hydration.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ui/skeleton.tsx:4`

```text
/**
 * 统一骨架原语 — 页面自拼 animate-pulse 条的收敛点。
 * 颜色统一 bg-enterprise-border：在 bg-enterprise-bg 与 bg-enterprise-surface
 * 两种底上都可见（Models/Datasets 曾用 surface 打 surface，加载时整块隐形）。
 * variant:
 *  - pulse（默认）— 低闪烁静默占位，适合会很快被内容替换的块
 *  - shimmer — 高光扫过，适合首屏主列表这类等待感明显的位置
 */
```
