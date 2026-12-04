---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0391-landing-closing-typography-follows-the-single-h1-and-subset-constraints.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 84c66db48ad1255d0d5a346a69171ed1a9d4315161d25575191c160dabea9367
---

# Frontend ADR-0391: Landing closing typography follows the single-h1 and subset constraints

## Context

closing.tsx uses large typographic copy and a closing eyebrow treatment.

## Decision

Maintain one page-level h1, respect the loaded font subsets, avoid an eyebrow capsule in closing, and keep the closing title responsive to translated text.

## Consequences

The page does not request unavailable font weights, duplicate the document outline, or clip localized headings.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/closing.tsx:19`, `src/pages/landing/closing.tsx:20`, `src/pages/landing/closing.tsx:21`, `src/pages/landing/closing.tsx:22`, `src/pages/landing/closing.tsx:23`, `src/pages/landing/closing.tsx:24`, `src/pages/landing/closing.tsx:26`, `src/pages/landing/closing.tsx:27`, `src/pages/landing/closing.tsx:28`, `src/pages/landing/closing.tsx:29`, `src/pages/landing/closing.tsx:30`, `src/pages/landing/closing.tsx:31`, `src/pages/landing/closing.tsx:32`

```text
// 两条美学约束来自仓内既有规则，不是偏好：
//   · 不用 h1 —— landing-serif-coverage.test.ts 钉死落地页 h1 有且仅有 1 个（首屏），
//     且 index.css 的 zh 衬线例外只放开 `.landing-shell h1`（Noto Serif SC 子集仅 331 字，
//     放开更多标题会逐字混排）。这里用 h2，zh 下走 sans 回落。
//   · 不挂 eyebrow 胶囊 —— DESIGN.md §6：「an eyebrow on every section is AI grammar」。
//     它不是章节，章节头的两件家具（图号 + 徽标）都不该在这里出现。
// 字号与字重取的是**章节头那一档**（text-3xl / sm:text-5xl）+ bold，而不是比章节头小一档：
//   · 它是全页最后被读到的东西，字号小一档（实测 24px vs 章节头 48px）读起来像脚注，
//     纸面留白压着一行小字，收尾就没有收住 —— 末屏该有的重量末屏自己拿。
//   · 「签名，不是又一章」这句话由**家具缺席**兑现，不靠字号：没有图号、没有徽标、
//     左对齐窄栏、三行一句话、后面直接两个动作。字重反过来比章节头更重（bold vs
//     semibold）—— 签名的排法是短促 emphatic，不是舒展。
//   · 断行规则与 SectionHeader 的 h2 逐条对齐（text-balance 不给：这里要三行各自成句）。
```
