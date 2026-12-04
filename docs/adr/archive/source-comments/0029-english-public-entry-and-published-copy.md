---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0029-english-public-entry-and-published-copy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 415c7658a6cf1418d1addece0c96b170407406f86258a5a8ae33394de4b3e408
---

# Frontend ADR-0029: English public entry and published copy

## Context

English routes need their own document for forced locale, hreflang and OG metadata, while dev/preview otherwise fall back to Chinese.

## Decision

Build en/index.html as a second input, rewrite extensionless /en documents in Vite and nginx, share the SPA bundle, and keep published copy and brand cards aligned.

## Consequences

Route changes require Vite, nginx, locale routing and metadata to move together; extensioned assets stay outside the fallback.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `en/index.html:7`

```text
<!-- English entry — served at /en/ (second Vite input; dev/preview via the
         en-entry-fallback middleware in vite.config.ts, prod via the /en/ locations
         in nginx.conf). Routes /en/* render the same SPA; language is forced by URL
         (src/lib/publicLocale.ts — the premise for the hreflang pair below).
         Copy = published en hero verbatim (src/locales/en.json landing.hero);
         og:image source file public/brand/og-card-en.html. -->
```

### `index.html:7`

```text
<!-- 文案取自已发布口径（docs/landing-copy.md hero 段，副标题原文未压缩）；
         og 为静态标签走 zh 优先（主受众），og:image 源文件 public/brand/og-card.html。
         英文公开页 /en/*（含英文 og 卡）见 en/index.html 第二入口 + src/lib/publicLocale.ts -->
```

### `nginx.conf:43`, `nginx.conf:44`, `nginx.conf:45`, `nginx.conf:46`

```text
# English entry — second Vite input (en/index.html) + its SPA subroutes
# (/en/login, …). Same revalidation contract as index.html: the exact-match
# location serves the document (internal-redirected from the /en/ fallback);
# headers repeated inline (child locations discard server-level ones).
```

### `vite.config.ts:17`, `vite.config.ts:18`, `vite.config.ts:19`, `vite.config.ts:20`, `vite.config.ts:85`, `vite.config.ts:86`

```text
// en/index.html is the second HTML input (English public pages at /en/*). dev +
// preview only know the root SPA fallback (→ /index.html, the zh document), so
// document requests under /en are rewritten to /en/index.html here; nginx.conf
// mirrors this with its /en/ locations. Asset URLs carry extensions and stay put.
// Two HTML inputs share the SPA bundle: index.html (zh, /) and
// en/index.html (en, /en/) — the latter carries the English og/hreflang head.
```
