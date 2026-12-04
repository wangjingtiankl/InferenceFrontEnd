---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0240-public-links-preserve-the-active-public-locale.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d972ee22fd0b609b7a16263ee29c25621214e1b58df92ae4f7c00f39820ae032
---

# Frontend ADR-0240: Public links preserve the active public locale

## Context

Public pages have parallel /en/* URLs, while console routes must not be localized.

## Decision

Map public targets through localizedPublicPath and pass console targets through unchanged.

## Consequences

Public navigation preserves hreflang/OG language without creating nonexistent localized console routes.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/PublicLink.tsx:6`

```text
/**
 * 公开页内 <Link>：当前处于 /en/* 时自动把公开目标映射到英文变体
 * （/login → /en/login，见 localizedPublicPath），控制台目标原样透传。
 * 仅用于公开页（Landing/Login/Register/legal）— 控制台内继续用 Link。
 */
```
