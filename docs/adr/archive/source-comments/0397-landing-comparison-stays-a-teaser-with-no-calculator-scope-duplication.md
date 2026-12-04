---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0397-landing-comparison-stays-a-teaser-with-no-calculator-scope-duplication.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1805324fc186c201aeecdca1ca6685006764c9018c7486fe3e863c287f8c6f3c
---

# Frontend ADR-0397: Landing comparison stays a teaser with no calculator scope duplication

## Context

compare.tsx is the public explanation section preceding the interactive calculator.

## Decision

Keep the section focused on axes and operational value; do not duplicate calculator controls, methodology detail, or unnecessary subtitles.

## Consequences

The landing narrative stays concise and the calculator remains the single place for parameter exploration.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/compare.tsx:84`, `src/pages/landing/compare.tsx:96`, `src/pages/landing/compare.tsx:136`

```text
/* 无副标题：标题已把决定命名完（谁扛），下面的横带与盒子自己扛得住。标题
            不复述行数 —— 行数一改，复述行数的标题立刻变假。 */
/* 算账盒 — 四行（包下来的价 / 人的时间 / 倍数 / 人日）+ 一行作用域。明细与口径
          折叠区都在 /calculator，本页不重复论证；数字来自 monthlyComparison，与计算器页
          同一派生面。 */
/* 作用域随盒子走 —— 倍数不许被读成「比公共 API 便宜」。 */
```
