---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0267-text-wipes-use-measured-boundaries-and-stable-anchors.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5fa781fba9320a0b5cde60871a5241ddbb4395f8e09ddfab174a4cb267b02994
---

# Frontend ADR-0267: Text wipes use measured boundaries and stable anchors

## Context

Localized labels change width, and clipping a right-aligned number can expose a misleading partial glyph.

## Decision

Cache boxes by id, content, and font size; measure after language/breakpoint changes; fade right-aligned strings whole; keep default gate width when measurement fails.

## Consequences

Wipes do not split characters, stale measurements do not survive translation, and non-measuring environments retain a fallback.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/render.ts:16`, `src/components/closedLoop/render.ts:23`, `src/components/closedLoop/render.ts:55`, `src/components/closedLoop/render.ts:536`, `src/components/closedLoop/render.ts:573`, `src/components/closedLoop/render.ts:583`

```text
/* ── 数字擦出 ─────────────────────────────────────────────
   每个擦出项 = { 裁切框, 锚点, 内容节点 }
     anchor 'l'：左对齐，裁切窗从文字左边缘往右长开（擦出）
     anchor 'r'：右对齐，整串字一次性淡入（不切字）
   右对齐不能切：窗从右往左长开时最右那个字先露头（半个 2 像问号）。
   淡入要写在文字自己身上 —— clipPath 子元素的 opacity 无效。 */
/** 文字实际边界缓存：按 id + 内容 + 字号缓存。
 *  字号要进 key —— 换语言或改断点之后宽度都会变。 */
// 右对齐：整串字一起淡入。裁切窗按文字实际边界取（不按写死的 498）。
/* ── 数字排版：量了再排 ─────────────────────────────────
   字号一变，横向位置就得跟着让位 —— 数字串是写死的宽度，
   换语言或改断点后必须重量一次。 */
// 闸门牌：牌宽跟着牌面文字走（中文四个字只要 80，英文整句要更宽）。
/* 量不到就用默认牌宽 */
```
