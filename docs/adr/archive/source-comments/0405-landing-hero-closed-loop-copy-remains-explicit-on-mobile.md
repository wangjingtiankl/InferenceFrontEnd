---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0405-landing-hero-closed-loop-copy-remains-explicit-on-mobile.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: afde677a0f0da97bd6a6bde720d83a855bbba7471cff87505ecb22383a0bfd70
---

# Frontend ADR-0405: Landing hero closed-loop copy remains explicit on mobile

## Context

hero.tsx contains the closed-loop capability statement and decorative mobile treatment.

## Decision

Keep the operational meaning in readable copy rather than relying on decoration, and avoid duplicate mobile-only claims.

## Consequences

The value proposition survives small screens and reduced visual treatments.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/hero.tsx:104`

```text
/* 右栏 —— 闭环动画（ClosedLoopFigure）：一个版本包沿训练 → 评测 → 部署走一圈，
          线上只留 3 个数，这 3 个数再飞回训练口，成为下一轮的训练输入。
          画的是「东西怎么在你手里转起来」这条机制本身，不是机柜间 ——
          机柜间只会说「我们有硬件」，而那是每家都有的说法。
          装饰只在 lg+ 出现：移动端右栏是叠在 CTA 与起价行下面的，图抢不动注意力
          也换不来东西，纯占垂直空间。 */
```
