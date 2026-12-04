---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0211-closed-loop-text-measurement-and-mobile-fallback-preserve-comprehension.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2dedbfda900aaac7f8cb4df61b299a49e3d930b2cecc852319bb034a0cd6b642
---

# Frontend ADR-0211: Closed-loop text measurement and mobile fallback preserve comprehension

## Context

The figure contains localized readouts and is hidden on narrow first screens.

## Decision

Remount the engine after a language change so text boxes refresh. On narrow screens omit the figure and expose its meaning through the localized role=img label.

## Consequences

Labels do not overflow after translation, and the hero keeps its primary claim and CTA in the first viewport.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ClosedLoopFigure.tsx:36`, `src/components/ClosedLoopFigure.tsx:84`, `src/components/ClosedLoopFigure.tsx:88`, `src/components/ClosedLoopFigure.tsx:89`

```text
// 底部读数栏是脚本写的（阶段随时间变），所以文案要交给引擎。
// 图里的文案随语言变，量的字宽也要重量一次 —— 换语言时重挂一次引擎。
// 右栏图位：窄屏不放图（首屏只有一个主张 + 一个 CTA，图会把 CTA 挤出首屏），
// 描述由 role=img 的本地化替代文案承担（landing.hero.figureLabel）。
```
