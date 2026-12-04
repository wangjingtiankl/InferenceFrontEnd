---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0404-landing-hero-layout-keeps-text-and-streaming-visualization-independent.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a6aefde327e1efb22e4b794071928e2fcb54db0b2a7cd53ab7917a979fbd6d92
---

# Frontend ADR-0404: Landing hero layout keeps text and streaming visualization independent

## Context

hero.tsx positions the copy column beside the inference-stream visual.

## Decision

Use a stable two-column layout with the visual as a supporting layer, and let text reflow independently on narrow screens.

## Consequences

Long translations and stream updates do not shift the primary message or overlap controls.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/hero.tsx:60`, `src/pages/landing/hero.tsx:69`

```text
/* 左列五件套（徽章/题/副题/CTA/咨询链）挂载错落上浮 — .landing-hero-stagger。
          2026-10-23：lg 起整列在右栏高度里**上下居中**（用户要的是垂直居中，
          往下走一点）—— 右栏那张闭环动画 557 高，左列只有 ~460，贴着顶排会让
          首屏左半边浮在角上；`lg:items-center` 让两列中线对齐，标题下移约 48px。
          水平方向仍是左对齐（那是全页的排版规则，别动）。 */
/* 不刷遮 stream 底色——彗星 z:-1 真在文字之下后，bg 反而成了
              比字形宽的隐形遮挡带；字隙间露出彗尾正是想要的效果。
              第二行 indigo 渐变（strong → ink 三元组），亮端随主题。 */
```
