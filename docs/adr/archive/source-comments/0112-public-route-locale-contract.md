---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0112-public-route-locale-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 90f5476f4fb0c39f53d4eac3ef87d74b2ccc6ad2860b24c790604b049e15589e
---

# Frontend ADR-0112: Public route locale contract

## Context

Public pages have localized /en variants, while console language remains a user preference.

## Decision

Maintain one public-path registry, derive URL language and localized public targets from it, and leave console targets unchanged.

## Consequences

Auth gates, public links, hreflang behavior, and language switching agree on which routes are public and when /en is required.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/publicLocale.ts:3`

```text
/**
 * 公开页（营销面）路由清单 — App.tsx 的无鉴权路由、AuthGate 的 refresh 跳过、
 * 公开页内互链（PublicLink）都以此为准。英文版 = 同一批公开页加 /en 前缀，
 * 语言由 URL 决定（/en/* 强制 en）— 这是 hreflang / og:locale:alternate 声明
 * 能成立的前提：爬虫看到的静态 HTML 与 URL 一一对应。
 *
 * 控制台路由不在此列：语言跟随用户偏好（stores/locale），URL 不携带语言。
 */
```
