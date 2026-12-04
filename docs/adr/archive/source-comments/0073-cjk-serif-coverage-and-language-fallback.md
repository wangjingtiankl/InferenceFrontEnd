---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0073-cjk-serif-coverage-and-language-fallback.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fb216cea8cc2e36ff2d63e530ccf12d476df33bf5927fb08b9826a168a9ed31a
---

# Frontend ADR-0073: CJK serif coverage and language fallback

## Context

The Noto Serif SC subset has about 331 glyphs, so unrestricted Chinese serif mixes glyph families; older 326-glyph references are stale.

## Decision

Keep English Source Serif, switch Chinese headings to paired sans via :lang(zh), exempt mono identifiers, and allow only the tested landing hero h1 back to serif.

## Consequences

New Chinese copy must update the subset or coverage guard; the hero exception stays narrow and test-enforced.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/index.css:282`, `src/index.css:337`, `src/index.css:349`

```text
/* 衬线仅用于标题与强调，保持纸张的“档案”感（en）；zh 由下方 :lang(zh) 无层规则统一切 sans —— 衬线子集不全，避免逐字混排 */
/* zh 标题一族一栈 — Noto Serif SC 子集仅 ~331 字，控制台标题（评测 / 合同结算 / 调优效果增量等）
   超出即衬线与回退逐字混排；i18n 同步 <html lang>（i18n/index.ts 初始 + stores/locale.ts 切换），
   故按 :lang(zh) 把 h1-h3 与 .font-serif 统一切到 sans 栈。无层规则可压过 utilities 层的 .font-serif；
   :not(.font-mono) 豁免显式等宽的机器标识标题（详情页 id/name-as-id），拉丁字形仍走 JetBrains Mono；
   en 标题保持 Source Serif 4 衬线不变。 */
/* 公开页首屏大标题例外 — 回到衬线栈，与 en 同族。上面那条 sans 回落是为防子集缺字
   逐字混排：Noto Serif SC 只有 331 字子集（2026-10-18 为 h1「模型你选，剩下的我们跑。」逐字核过，
   选/剩/下/我/们/跑 均在子集内；此前为「模型你带来，…」补的 带 现已不在 h1），而 zh 落地页**其余**标题（块 01–05 的章节题与用例目录）
   用到的汉字远多于此，整段放开会变成衬线与黑体混排。hero h1 的字形逐个核过、全在子集内，
   故只放开它；其余标题继续走 sans。守卫：src/pages/landing-serif-coverage.test.tsx
   从 woff2 的 cmap 直接比对，改 hero 标题文案即会红。 */
```

### `tailwind.config.js:116`, `tailwind.config.js:117`, `tailwind.config.js:118`

```text
// CJK 回退到 sans（雅黑/苹方）而不是 generic serif — 326 字衬线子集不覆盖控制台标题，
// 落到 SimSun 会得到点阵感宋体标题；拉丁字符仍走 Source Serif 4 衬线。
// zh 页面标题进一步由 index.css 的 :lang(zh) 无层规则整族切 sans（子集缺字防逐字混排）。
```
