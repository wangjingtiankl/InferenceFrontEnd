---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0090-closed-loop-responsive-and-svg-geometry-rules.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d8e4a152af0e5ccd30aa8fb6daa628fe390aac109dbe347107dc36170115c74c
---

# Frontend ADR-0090: Closed-loop responsive and SVG geometry rules

## Context

The figure must fit the right column, disappear on mobile, expose script-driven SVG colors, and size tickets to font metrics.

## Decision

Do not set display:flex in late CSS, tie width to the 52% column with a max fallback, use custom properties for SVG stroke/filter, and size ticket rectangles in CSS rather than setAttribute.

## Consequences

Tailwind hidden stays authoritative on mobile, script colors are not overridden, and font changes do not overflow tickets.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/styles/late.css:424`, `src/styles/late.css:431`, `src/styles/late.css:531`, `src/styles/late.css:535`, `src/styles/late.css:584`, `src/styles/late.css:672`

```text
/* 窄屏不出图：外层带 Tailwind 的 hidden lg:flex。
   这里只留几何属性 —— 一旦在这里写 display:flex，
   后加载的样式表会盖掉 Tailwind 的 hidden，窄屏就把图放出来了。 */
/* 图宽 = 右栏列宽（hero.tsx 的 lg:grid-cols 是 [minmax(0,1fr)_52%]，右栏吃内容宽的一半）。
   跟着内容宽走而不是定值：落地页外层 max-w-[1200px]，内容宽 1152 → 图 599。
   480 → 599 是这一轮唯一要的效果；再大它就从「配图」变成「主视觉」，
   左列标题被压成配角。max-width 只是外层容器再变宽时的兜底。 */
/* ── 探针：焊盘点 ──
   stroke 走自定义属性：脚本要改颜色，CSS 规则会盖掉表现属性 */
/* ── 芯片卡 ──
   stroke / filter 走自定义属性，脚本才写得进去（脚本只写表达式） */
/* 小票的盒子跟着字号走：字号一变，盒子不变的话字就捅出票外。
   用 CSS 几何属性（x/y/width/height）改矩形尺寸，SVG 表现属性会被 CSS 盖掉，
   所以必须走 CSS，不能靠脚本 setAttribute。
   盒宽 30（原版 28）：原版的等宽字体比落地页的 JetBrains Mono 窄 1.2 个单位，
   照抄 28 会让「12.4k」探出票框 —— 原版自己的规矩是「票盒跟着字号走」，这里按规矩办。 */
/* 图形只出现在 lg+（.closed-loop-figure 带 hidden lg:flex）：
   落地页首屏在窄屏上只有一个主张 + 一个 CTA，图会把 CTA 挤出首屏。
   所以没有窄屏专用字号：窄屏根本不出图。 */
```
