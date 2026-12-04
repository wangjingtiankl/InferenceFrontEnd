---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0031-self-hosted-font-delivery.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b0f8e60b4c9763283f8aee4a75e9f82990ab6c3bcb5a7f586dd0912bb8ba6b9a
---

# Frontend ADR-0031: Self-hosted font delivery

## Context

Public pages should avoid Google Fonts runtime dependencies and work offline.

## Decision

Serve local subset woff2 files with swap and system fallbacks, without preloads or extra first-screen requests. The older 58KB/326-glyph serif figures are stale; the current declaration is 61KB/331 glyphs.

## Consequences

Asset changes must preserve coverage, swap and fallback behavior; comment metadata is descriptive, not authoritative.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `en/index.html:35`

```text
<!-- 19 自托管：移除 Google Fonts 运行时依赖，字体由 /fonts/*.woff2 本地提供（见 src/index.css @font-face, 子集 46/58KB） -->
```

### `index.html:32`

```text
<!-- 19 自托管：移除 Google Fonts 运行时依赖，字体由 /fonts/*.woff2 本地提供（见 src/index.css @font-face, 子集 46/58KB） -->
```

### `src/styles/fonts.css:1`

```text
/* 19 自托管字体 — 本地 woff2，子集化中文，swap 避免 FOIT/CLS，无 CDN 运行时依赖
   - 衬线标题 Source Serif 4 latin (variable 600-700, 120KB) + Noto Serif SC 子集 (58KB, 326 字 vs 完整 15MB)
   - 无衬线正文 Public Sans latin (27KB, 400-700 variable) + Noto Sans SC 子集 (46KB, 326 字 vs 完整 11MB)
   - 展示标题 Geist latin (29KB, 100-900 variable) — landing/auth 大标题栈首项；无 CJK，中文回落系统栈
   - 等宽 JetBrains Mono latin (31KB, 400-500 variable)
   - 子集字符：页面实际出现的 326 个中文 + 标点（src 与 index.html 收集），经 pyftsubset woff2 压缩
   - 首屏请求不增加：移除 Google Fonts 1 CSS + 2 preconnect，仅按需加载本地 woff2（无 preload，0 额外首屏请求）
   - 离线兜底：所有栈均含系统字体 PingFang SC / Hiragino Sans GB / Microsoft YaHei / Songti SC / SF Mono
*/
```
