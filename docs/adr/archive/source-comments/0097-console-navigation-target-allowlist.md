---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0097-console-navigation-target-allowlist.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c33f187c635b5d6fd50e71d31a96d40c5f1d5de1e99f3b0ec5aa3f48560c047f
---

# Frontend ADR-0097: Console navigation target allowlist

## Context

Backend-authored notification and announcement links become rendered console hrefs, including links rendered before authentication.

## Decision

Accept only safe console-relative paths and apply a narrower public-page gate to pre-auth announcements while preserving /en public links.

## Consequences

Absolute, protocol-relative, backslash, whitespace, and control-character targets are rejected; anonymous readers are not sent into authenticated dead ends.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/consolePath.ts:1`, `src/lib/consolePath.ts:2`, `src/lib/consolePath.ts:3`, `src/lib/consolePath.ts:4`, `src/lib/consolePath.ts:5`, `src/lib/consolePath.ts:6`, `src/lib/consolePath.ts:8`, `src/lib/consolePath.ts:9`, `src/lib/consolePath.ts:10`, `src/lib/consolePath.ts:11`, `src/lib/consolePath.ts:12`, `src/lib/consolePath.ts:13`, `src/lib/consolePath.ts:14`, `src/lib/consolePath.ts:24`, `src/lib/consolePath.ts:26`, `src/lib/consolePath.ts:27`, `src/lib/consolePath.ts:28`, `src/lib/consolePath.ts:29`, `src/lib/consolePath.ts:30`, `src/lib/consolePath.ts:32`, `src/lib/consolePath.ts:33`

```text
// Console-relative path whitelist — the ONE check every operator- or
// backend-authored "open this in the console" target passes before it may
// become a rendered href. Shared by the notifications inbox
// (data.actionUrl) and the announcements board (actionUrl); the backend
// refuses the same shapes at write time, so a bad row can never turn a
// console surface into a redirect off the product.
// Accepted: `/path`, `/path?query`, `/path#frag` — a leading slash followed
// by no whitespace and no backslash.
// Rejected: absolute URLs (`https://…`, `javascript:…`), protocol-relative
// (`//host/…` — an absolute URL in disguise), backslash variants
// (`/\host/…` — browsers collapse `\` to `/`, making it `//host/…` the
// moment the href leaves the router), bare paths, and any whitespace or
// control char.
// 落地页公告栏的收窄白名单 —— 与 `toConsolePath` 同一个语法闸门，再加一道公开面闸门。
// 为什么要第二道：公告的 `actionUrl` 由运营在控制台写，`toConsolePath` 只保证它是
// 一个站内路径。而落地页公告栏在**登录之前**渲染，指向 `/dashboard` 的条目对匿名
// 读者是一条死链（撞 AuthGate 回 /login，点的人不知道自己被登录墙拦了）。控制台侧
// 的收件箱与公告管理板仍然需要深链，所以收窄只发生在这个导出函数里，不动
// `toConsolePath` 本身 —— 后者是控制台面的真源。
// /en/* 也放行：英文落地页上的公告 CTA 指向 `/en/docs` 是正常运营写法
// （`isPublicPath` 认这一族；`PublicLink` 自己再做语言前缀归一）。
```
