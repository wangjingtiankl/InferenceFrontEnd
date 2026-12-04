---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0039-apple-touch-icon-uses-an-unrounded-full-bleed-tile.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 36d96e113583d32944ddde95b7ebfe94402fb3fd2f31916c2af1045a71d4cb3f
---

# Frontend ADR-0039: Apple touch icon uses an unrounded full-bleed tile

## Context

Apple applies its own rounded mask and the mark/background are shared with the favicon.

## Decision

Screenshot the 180x180 source without pre-rounded corners, using #111113 and the scaled inline mark geometry.

## Consequences

Pre-rounding double-masks the icon; favicon changes require regenerating the touch icon.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `public/brand/apple-touch-icon.html:6`

```text
<!--
  apple-touch-icon 源文件 — 用无头浏览器以 180×180 视口截图导出 public/apple-touch-icon.png：
    agent-browser set viewport 180 180
    agent-browser open file:///F:/InferenceFrontEnd/public/brand/apple-touch-icon.html
    agent-browser screenshot ../../apple-touch-icon.png
  Apple 自己做圆角遮罩 → 全出血方tile，不预置 rx。tile 底色与 favicon.svg 同 #111113，
  mark 直用 ../favicon.svg 内嵌几何（4.5/17 描边方 + 21/21 实心方）放大 4.7×。
-->
```
