---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0400-landing-section-indices-are-the-single-narrative-source-of-truth.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7f58012f9f34da93dec0d79af597e2d7e787f4e9614bc41878daa1b911c3f2a3
---

# Frontend ADR-0400: Landing section indices are the single narrative source of truth

## Context

content.ts defines section identifiers and indices consumed by chrome, comparison, and closing.

## Decision

Use the shared index map for all numbered sections and resolve an unknown identifier to a stable fallback rather than deriving a new order locally.

## Consequences

Navigation, rail highlighting, and section numbering remain synchronized as the page changes.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/content.ts:26`, `src/pages/landing/content.ts:27`, `src/pages/landing/content.ts:28`, `src/pages/landing/content.ts:29`, `src/pages/landing/content.ts:30`, `src/pages/landing/content.ts:31`, `src/pages/landing/content.ts:32`, `src/pages/landing/content.ts:33`, `src/pages/landing/content.ts:34`, `src/pages/landing/content.ts:35`, `src/pages/landing/content.ts:43`

```text
// 落地页图号只在这里排一次：`Landing.tsx` 的 railSections 与各 section 的
// <SectionHeader index> 都从这张表取，图号 = 数组下标 +1。改节序 = 改这里的数组序，
// 两处渲染不可能各报各的号（此前是两处手写，靠注释要求「两处同改」，漏一处即右缘
// 导航轨与章节头对不上，且不报错）。
// 每个 id 与 section 的 DOM id 锚点同名 —— 锚点不随节序变，导航/页脚链接因此不用动。
// 四块各承担读者的一个决定（docs/landing-rewrite-brief.md §2.2）：主权 → 机制 →
// 对照 → 价格。
// 首屏 hero 与收尾块都不进数组，因此二者都没有图号：前者是承诺，后者是签名，都不是
// 读者的第 N 个决定。编号水印存在的判据是「决定序列就是那个数」（DESIGN.md §6 /
// PRODUCT.md Anti-references），给一个不是决定的东西编号会让那条论证开始说谎。
/** 图号字符串（'01'…'04'）—— 未知 id 返回 null，调用方据此不渲染图号而不是印 undefined。 */
```
