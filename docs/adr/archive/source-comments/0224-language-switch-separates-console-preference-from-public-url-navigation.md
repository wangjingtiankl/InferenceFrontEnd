---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0224-language-switch-separates-console-preference-from-public-url-navigation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 43147406b8cadf2394e30add3b91cb3a71a70adbe1071e942238e3dd0095825f
---

# Frontend ADR-0224: Language switch separates console preference from public URL navigation

## Context

Console language is stored preference, while public language is part of the URL and SEO contract.

## Decision

Synchronize i18n and the locale store both ways. On public pages navigate to the localized /en path and persist preference; in console only set the store.

## Consequences

The toggle never disagrees with content, and public hreflang/OG language remains truthful.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/LanguageSwitch.tsx:16`, `src/components/LanguageSwitch.tsx:17`, `src/components/LanguageSwitch.tsx:23`, `src/components/LanguageSwitch.tsx:24`

```text
// 高亮以 i18n 当前语言为准（受控），store 仅作为切换入口 — 两者通过本 effect 双向同步，
// 彻底避免「内容已切语言但胶囊高亮不跟随」的失步。
// 公开页语言与 URL 绑定（/en/* 强制 en — hreflang/OG 语义，见 src/lib/publicLocale.ts）：
// 切换 = 跳到对应语言的 URL（+ 持久化偏好，控制台接着生效）。控制台维持纯 setLocale。
```
