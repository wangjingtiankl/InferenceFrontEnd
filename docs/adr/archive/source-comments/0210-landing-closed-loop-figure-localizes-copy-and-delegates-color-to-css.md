---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0210-landing-closed-loop-figure-localizes-copy-and-delegates-color-to-css.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d715fd17b11069c94b140b567d323ac6a0a1faa0c2abdf59b6f3ad19d28da3e1
---

# Frontend ADR-0210: Landing closed-loop figure localizes copy and delegates color to CSS

## Context

The same SVG serves Chinese and English public pages under class-driven light and dark themes.

## Decision

Inject all copy through i18n, express colors through CSS variables, and keep raw hex values in late.css.

## Consequences

One SVG supports both locales and themes without hard-coded copy or theme-invariant colors.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ClosedLoopFigure.tsx:16`, `src/components/ClosedLoopFigure.tsx:17`, `src/components/ClosedLoopFigure.tsx:18`, `src/components/ClosedLoopFigure.tsx:19`, `src/components/ClosedLoopFigure.tsx:101`

```text
//   ① 文案走 i18n —— `/` 与 `/en/` 共用同一张 SVG，SVG 里不能写死中文；
//   ② 颜色走 CSS 变量 —— 落地页主题是 .light / .dark 类驱动，不是媒体查询；
//   ③ TSX 里不写裸 hex —— token 守卫（scripts/check-tokens.mjs）只扫 .ts/.tsx，
//      颜色值全部搬到 src/styles/late.css 的闭环动画段。
/* 渐变与滤镜的颜色值都在 late.css（token 守卫不许 TSX 里出现裸 hex） */
```
