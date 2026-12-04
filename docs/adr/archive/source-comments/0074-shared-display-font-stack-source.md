---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0074-shared-display-font-stack-source.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fc6aa41cb3090dbe7ec1e4384a477c097e125412b687bf8f7edcf9a8419962f0
---

# Frontend ADR-0074: Shared display font stack source

## Context

Tailwind and inline landing styles need the same display stack without duplicate copies.

## Decision

Define --font-head once and have Tailwind font-head and landing HEAD_FONT reference it, with explicit CJK fallback after Geist.

## Consequences

Stack changes happen in one place; duplication would allow drift and mixed glyphs.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/index.css:285`

```text
/* 大标题展示栈 — Geist（latin 展示体）后显式接 CJK：zh 字形不再落到无配对的
     system-ui（中英混排字重跳变），与下方 :lang(zh) 的标题配对同族。
     真源只有这一处：Tailwind 的 font-head 工具类（tailwind.config.js fontFamily.head）
     与落地页 HEAD_FONT（pages/landing/content.ts，行内样式要用字符串）都只引用它，
     三处不会再各写各的字体栈。 */
```

### `tailwind.config.js:121`, `tailwind.config.js:122`, `tailwind.config.js:123`

```text
// 大标题展示栈（Geist + 显式 CJK 回退）——只引用不复制：真源是 index.css 的
// --font-head，落地页 HEAD_FONT 引用的是同一个 token（行内样式拿不到 Tailwind 配置，
// 故走 CSS 变量而不是 JS 常量）。工具类与行内样式因此不可能各漂各的字体栈。
```
