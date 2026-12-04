---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0040-standalone-open-graph-card-source-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8a0b388529d4fb2361ca5f7a9b797507542fdc182baf4a5253b0e9688bdd0e76
---

# Frontend ADR-0040: Standalone Open Graph card source contract

## Context

Social cards are screenshot-generated brand surfaces with published copy, local fonts and layout-specific colors.

## Decision

Keep reproducible 1200x630 sources, raw brand hex outside app tokens, bold sans CJK for preview stability, and bottom corners reserved for the title block.

## Consequences

Copy/font/brand changes require regenerating both cards; app token changes do not propagate automatically.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `public/brand/og-card-en.html:6`

```text
<!--
  en og:image 源文件 — 用无头浏览器以 1200×630 视口截图本页导出 public/og-card-en.png：
    agent-browser set viewport 1200 630
    agent-browser open file:///F:/InferenceFrontEnd/public/brand/og-card-en.html
    agent-browser screenshot ../../og-card-en.png
  版式与 og-card.html（zh 卡）逐像素同构，仅 hero 文案换英文已发布口径
  （src/locales/en.json landing.hero title1/title2，与 en/index.html og:title 一致）。
  字体走 public/fonts 自托管子集（相对路径），Geist latin 子集覆盖全部字形。
  品牌资产同 preview.html 先例：hex 直写，不走 src token 体系。
-->
```

### `public/brand/og-card.html:6`

```text
<!--
  og:image 源文件 — 用无头浏览器以 1200×630 视口截图本页导出 public/og-card.png：
    agent-browser set viewport 1200 630
    agent-browser open file:///F:/InferenceFrontEnd/public/brand/og-card.html
    agent-browser screenshot ../../og-card.png
  文案全部取自已发布口径（docs/landing-copy.md）：hero title1/title2、curl 命令、
  <title> 标语、页脚图纸标题栏词汇。字体走 public/fonts 自托管子集（相对路径），
  CJK 回落系统栈（渲染机为 Windows → Microsoft YaHei）。标题带衬线属页面 hero h1
  （Noto Serif SC 子集，见 src/index.css）——两张分享卡都刻意不跟，与 en 卡同例：
  1200×630 预览里黑体起笔更稳，卡是它自己的表面，不是页面的截图。
  品牌资产同 preview.html 先例：hex 直写，不走 src token 体系。
-->
```
