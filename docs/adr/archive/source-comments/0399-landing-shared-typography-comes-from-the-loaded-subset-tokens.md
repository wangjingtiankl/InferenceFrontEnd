---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0399-landing-shared-typography-comes-from-the-loaded-subset-tokens.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 327645e434898ece3029d78e8f61beabb1d2cb09a72691dce51c47eacef91899
---

# Frontend ADR-0399: Landing shared typography comes from the loaded subset tokens

## Context

content.ts defines display typography used across landing components.

## Decision

Reuse the shared font-weight and tracking tokens supported by the landing font subset instead of introducing arbitrary weights.

## Consequences

Headings remain visually consistent and the browser does not synthesize unsupported faces.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/content.ts:18`, `src/pages/landing/content.ts:19`, `src/pages/landing/content.ts:20`, `src/pages/landing/content.ts:21`, `src/pages/landing/content.ts:22`

```text
// 大标题字体栈 — 引用 index.css 的 --font-head（Geist + 显式 CJK 回退），不复制栈本身：
// Tailwind 的 font-head 工具类（tailwind.config.js fontFamily.head）指的是同一个 token，
// 字体栈因此只有一处真源，调用点不可能各漂各的。
// 保持字符串常量是因为落地页钩子把它直接写进行内 style，font-family 的 var() 在行内
// 样式同样成立，计算值与写成字面量完全一致。
```
