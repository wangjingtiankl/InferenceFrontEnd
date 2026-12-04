---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0182-announcements-are-platform-level-and-cta-safe.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b83b920c3e82898ae165f5f14c0a2d4e3a8030f42ffe4cb2e6bdec3787297f92
---

# Frontend ADR-0182: Announcements are platform-level and CTA-safe

## Context

The announcements resource and its pure-surface tests.

## Decision

Use non-org query keys for the unauthenticated platform board, preserve PATCH absent-versus-null semantics, validate CTA paths for console and anonymous public readers, and fall back from optional English copy to required Chinese copy.

## Consequences

Announcements work for landing visitors without org context and cannot turn legacy or hand-edited rows into external redirects or dead anonymous links.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/announcements.test.ts:1`, `src/lib/resources/announcements.test.ts:2`, `src/lib/resources/announcements.test.ts:3`, `src/lib/resources/announcements.test.ts:4`

```text
// Announcements resource — the pure surface: the CTA whitelist (shared with
// the notifications inbox via toConsolePath), locale fallback, and the
// non-org key tuples. Network fetchers are exercised end-to-end by
// mock/announcements.test.ts against the seeded mock server.
```

### `src/lib/resources/announcements.ts:11`, `src/lib/resources/announcements.ts:12`, `src/lib/resources/announcements.ts:13`, `src/lib/resources/announcements.ts:14`, `src/lib/resources/announcements.ts:50`, `src/lib/resources/announcements.ts:90`, `src/lib/resources/announcements.ts:101`, `src/lib/resources/announcements.ts:110`

```text
// PLATFORM-LEVEL, not org-scoped: no ?orgId= rides any call — the board is
// identical for every reader, and the public list answers unauthenticated
// landing visitors. Keys are therefore plain `as const` tuples, not
// OrgQueryKey factories — never hang this domain on useOrgQuery.
/** PATCH /admin/announcements/{id}: absent field untouched, explicit null clears. */
/**
 * The announcement's CTA target — a console-relative path or null. The same
 * whitelist the notifications inbox applies (toConsolePath): the backend
 * already refuses absolute/protocol-relative/backslash shapes at write
 * time, this is the render-side belt so a legacy or hand-edited row still
 * degrades to copy instead of becoming a link off the product.
 */
/**
 * 落地页公告栏的 CTA 目标 — 语法闸门之外再过一道公开面白名单
 * （`toPublicPath`）。控制台侧（收件箱、公告管理板）仍用 `announcementActionPath`
 * 拿深链；只有落地页在登录之前渲染，那里指向 `/dashboard` 的条目对匿名读者是死链。
 */
/** Localized copy with zh fallback — titleZh is required at write time, the
 *  en fields are optional, so a zh-only announcement is a normal state. */
```
