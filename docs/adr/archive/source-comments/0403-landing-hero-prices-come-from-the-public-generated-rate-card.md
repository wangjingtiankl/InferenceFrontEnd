---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0403-landing-hero-prices-come-from-the-public-generated-rate-card.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9e64a230da2581337eb36ad819577edb0cdda0ff90027ac45735f2bfe4895f25
---

# Frontend ADR-0403: Landing hero prices come from the public generated rate card

## Context

hero.tsx displays starting-price and comparison claims derived from public pricing data.

## Decision

Read starting prices and related public claims from the generated rate card and shared formatting, never from hand-entered numbers.

## Consequences

Published prices and rounding stay aligned with pricing and comparison surfaces.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/hero.tsx:23`, `src/pages/landing/hero.tsx:24`, `src/pages/landing/hero.tsx:94`

```text
// 起价 —— 平台自己生成的发布费率卡里最便宜的两个窗（真源：后端
// `scripts/public-rate-card.ts`）。页面里没有价格字面量，改价只改后端真源一处。
/* 起价行 — 与块 04 的价目表同一口径（价格真源是平台生成的发布费率卡
            `src/lib/publicRateCard.generated.ts`，改价只改后端真源一处），把「多少钱」
            提到首屏。公开面只给起价，承诺由控制台的报价给。 */
```
