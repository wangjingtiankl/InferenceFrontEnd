---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0392-landing-closing-layout-and-reveal-share-one-alignment-grid.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3a3f98db6a4e5c18d8b2ee7842eb88ed102337d0f66b9ed3693ecac4572b4d0c
---

# Frontend ADR-0392: Landing closing layout and reveal share one alignment grid

## Context

closing.tsx aligns its heading, body copy, actions, and reveal transition.

## Decision

Use the shared 720px closing measure, align heading and actions consistently, and trigger reveal only when both reveal and in-view classes are present.

## Consequences

The closing block remains balanced across breakpoints and remains readable without animation.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/closing.tsx:34`, `src/pages/landing/closing.tsx:35`, `src/pages/landing/closing.tsx:36`, `src/pages/landing/closing.tsx:37`, `src/pages/landing/closing.tsx:38`, `src/pages/landing/closing.tsx:39`, `src/pages/landing/closing.tsx:62`, `src/pages/landing/closing.tsx:75`

```text
// 对齐 —— 不是偏好，是排版事实： —— 两条都不是偏好，是排版事实：
//   · **左对齐**，不居中。居中会把三行长短不一的整句变成一个**楔形**：左右两侧同时参差，
//     读起来是诗，不是收尾（实测截图对比过）。左对齐只让右缘参差，左缘是一堵齐平的墙，
//     那才是「三句话立在那儿」的形状。顺带把最强的一句放在首行左端当锚 —— 居中会把最宽的
//     「不猜卡多大。」顶到视觉中线，反而把首句挤到次位。
//   · 两个动作跟着同一根左缘。块内没有别的东西可挂，居中按钮会浮在半空。
/* 本块左对齐，自成一根左轴（首屏左栏 2026-10-23 起是上下居中的，不再与首屏共线）。
          ⚠ landing-head-reveal 只「藏」不「显」：CSS 是 `.landing-head-reveal > * {opacity:0}`，
          必须同时挂 useHeadReveal 给的 landing-head-in 才会升起来。少挂一次三行就永久不可见。 */
/* 两个动作，与 Baseten / Fireworks / Together 的收尾同构：自助 + 找人。
            目的地都是页面上已有的 —— 主 CTA 是首屏同一根分叉（usePrimaryCta），联系走
            ContactModal，与顶栏、页脚「联系我们」同一个目的地同一个动词（§1 规则 3）。
            390 首屏那道「三个 CTA 把主 CTA 挤到 top = −259px」的约束只管首屏，页面末尾
            没有那个空间压力。 */
```
