---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0389-landing-closing-is-an-unnumbered-signature-section.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e56107aa1d79658df436b4c86588b785314022b15f5849b97ed771ecd2c2d9f8
---

# Frontend ADR-0389: Landing closing is an unnumbered signature section

## Context

closing.tsx renders the final call-to-action after the numbered explanation sections.

## Decision

Treat closing as a signature, not a fifth numbered decision, and exclude it from the numbered section contract.

## Consequences

The narrative has four substantive decision sections while the final CTA remains visually distinct.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/closing.tsx:3`, `src/pages/landing/closing.tsx:4`, `src/pages/landing/closing.tsx:5`, `src/pages/landing/closing.tsx:6`, `src/pages/landing/closing.tsx:7`, `src/pages/landing/closing.tsx:8`

```text
// 它**不是**第五个编号块，也因此不进 LANDING_SECTIONS：右缘轨、页脚锚点与图号都
// 只认那块数组（content.ts），收尾块不占图号、不进轨。理由是编号水印存在的判据是
// 「决定序列就是那个数」（DESIGN.md §6 / PRODUCT.md Anti-references）—— 01–04 是
// 读者的四个决定（带得走吗 → 跑得通吗 → 凭什么信 → 多少钱），收尾不是决定，是签名。
// 首屏 hero 早就是这个形状：不在数组里，因此没有图号（content.ts 的 LANDING_SECTIONS
// 注释原话），收尾块与它同构。
```
