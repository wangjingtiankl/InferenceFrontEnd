---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0317-landing-serif-headings-are-limited-to-the-bundled-glyph-subset.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 16265708de88f48c8f5afe011d0a089d26c3ea6e8b8989f0240378aa458a8e32
---

# Frontend ADR-0317: Landing serif headings are limited to the bundled glyph subset

## Context

The public hero h1 uses a 326-glyph Noto Serif SC subset because a full weight is about 15 MB. Missing glyphs fall back per character and create mixed serif and sans headings that static checks cannot see.

## Decision

Only the hero h1 receives the serif exception, and its Chinese glyphs must be a subset of the actual woff2 cmap. The test parses cmap directly with Node Brotli, handles untransformed cmap table variants, excludes Latin text served by Source Serif 4, and rejects vacuous passes where no h1 or only an i18n key path was found.

## Consequences

Hero copy changes must preserve glyph coverage or expand the font asset deliberately. New serif selectors require updating the guard, and the repository must not maintain a second hand-written character inventory that can drift from the font.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing-serif-coverage.test.tsx:1`, `src/pages/landing-serif-coverage.test.tsx:2`, `src/pages/landing-serif-coverage.test.tsx:3`, `src/pages/landing-serif-coverage.test.tsx:4`, `src/pages/landing-serif-coverage.test.tsx:5`, `src/pages/landing-serif-coverage.test.tsx:6`, `src/pages/landing-serif-coverage.test.tsx:7`, `src/pages/landing-serif-coverage.test.tsx:8`, `src/pages/landing-serif-coverage.test.tsx:49`, `src/pages/landing-serif-coverage.test.tsx:83`, `src/pages/landing-serif-coverage.test.tsx:84`, `src/pages/landing-serif-coverage.test.tsx:105`, `src/pages/landing-serif-coverage.test.tsx:169`, `src/pages/landing-serif-coverage.test.tsx:170`, `src/pages/landing-serif-coverage.test.tsx:183`, `src/pages/landing-serif-coverage.test.tsx:184`

```text
// 落地页衬线标题的字形覆盖守卫（`src/index.css` 的「公开页首屏大标题例外」）。
// zh 下 `.landing-shell h1` 被指回衬线栈，而 `Noto Serif SC` 只有 326 字的子集
// （完整字体 15MB/weight，装不起）。子集缺字时浏览器逐字回退，标题会变成衬线与黑体
// 混排 —— 编译、lint、快照全都不报错，只有人眼能看见。所以例外只放开 hero h1：
// 全页标题的 133 个汉字里有 47 个不在子集内，h1 的那几个在。
// 这里把「h1 字形 ⊆ 子集」钉成机器断言：改 hero 标题文案即会红。
// 覆盖集合直接从 woff2 的 cmap 读（node 自带 brotli，无新依赖），不维护第二份字符清单。
// 选择器与 CSS 那条规则手工同步 —— 放开更多标题时，改这一处即可看到还剩哪些字缺。
// WOFF2 表目录里 cmap 未被 transform，字节在解压流里原样出现，所以能直接解析 format 4/12/13。
// transformLength 只在「该表真的被转置过」时出现：glyf/loca 的 null 变换是版本 3，
// 其余表是版本 0（cmap 因此恒为原样字节，可直接解析）。
// endCode[] + reservedPad(2) + startCode[] + idDelta[] 之后才是 idRangeOffset[]
// 与 src/index.css 的例外规则同一套选择器；h1 里的拉丁（curl / API）走 Source Serif 4，
// 不受子集字数限制，故只核汉字。
// 落地页只有一个 h1，且 i18n 未初始化时 t() 会返回 key 路径（纯 ASCII）——
// 两条一起挡住「什么都没取到也算绿」。
```
