---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0414-missing-public-prices-use-quotation-fallback-and-accessible-transitions.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0dddf4197c6235743c62dc10c31a8db1adc6bdf6e2286ed1e061c0cc925e1bd7
---

# Frontend ADR-0414: Missing public prices use quotation fallback and accessible transitions

## Context

pricing.tsx handles absent rate-card entries, visually hidden status text, and fading price changes.

## Decision

Render “按需报价” when no published price exists, announce meaningful changes to assistive technology, and use fade motion only as progressive enhancement.

## Consequences

The UI never guesses a price or shows a dead dash, and reduced-motion users retain stable readable content.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/pricing.tsx:183`, `src/pages/landing/pricing.tsx:184`, `src/pages/landing/pricing.tsx:188`, `src/pages/landing/pricing.tsx:191`

```text
// 这一档没有发布价时不写「—」：破折号是死数，读者看不出是装不下还是
// 页面坏了。公开面不猜价，回落到「按需报价」（控制台按读者声明的负载报价）。
/* 读屏时这一格是「包天 ¥225」而不是孤零零一个数 —— 时长档是
                        这一列的含义，不写出来就只剩一个金额。 */
/* key 换档即重挂载，motion-fade 于是重放一次淡入：价格换档是可见的
                        过渡，不是数字被就地替换。 */
```
