---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0128-public-language-follows-url-without-changing-preference.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3c4aba9d9b12ff6cfad09daa480a714196f03bf409da805e83ddfe04c8e02fbc
---

# Frontend ADR-0128: Public language follows URL without changing preference

## Context

LocaleGate, i18n bootstrap, and the locale store apply language for public URLs and console preference.

## Decision

Derive public language from /en/* for document metadata, otherwise use the stored or navigator preference; rendering synchronization must not persist a preference.

## Consequences

hreflang and Open Graph language stay correct while merely visiting an English deep link leaves the user preference unchanged.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/App.tsx:102`

```text
/**
 * 公开页语言由 URL 决定（/en/* 强制 en，其余交给偏好 — 语义见 src/lib/publicLocale.ts，
 * 这是 hreflang / og:locale:alternate 声明成立的前提），控制台跟随用户偏好。
 * applyLocale 不落盘：路过 /en/ 深链不改写 localStorage 偏好，偏好只在用户显式
 * 切换（LanguageSwitch → setLocale）时写入。
 */
```

### `src/i18n/index.ts:8`, `src/i18n/index.ts:9`

```text
// URL 声明的语言优先（/en/* 强制 en — hreflang/OG 语义，见 src/lib/publicLocale.ts），
// 否则用户偏好（localStorage → navigator）。控制台/zh 公开页不在此改写。
```

### `src/stores/locale.ts:9`

```text
/** 渲染态同步（URL 规则/偏好回放）— 不落盘，避免「路过 /en/ 就改写偏好」。 */
```
