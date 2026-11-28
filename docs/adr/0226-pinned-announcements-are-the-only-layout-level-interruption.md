---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0226: Pinned announcements are the only Layout-level interruption

## Context

Most announcement content belongs to Dashboard or landing, while an operator-pinned item may interrupt the console.

## Decision

Reserve the Layout banner for pinned entries, persist dismissal by announcement id, reuse the public cache, and accept only filtered console-relative action paths.

## Consequences

New pinned announcements can appear, dismissed ones do not nag, and ordinary announcements stay in their own surfaces.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/Layout.tsx:91`, `src/components/Layout.tsx:92`, `src/components/Layout.tsx:93`, `src/components/Layout.tsx:139`

```text
// 置顶公告横幅 —— 只有 pinned 条目配得上 Layout 级打断（公告板的普通内容住
// Dashboard 区块/Landing 顶条）。关闭态存公告 id（localStorage）：新置顶公告
// 仍会冒出来，关过的不会再来烦。共享 announcementsKeys.public 缓存。
/* 置顶公告横幅 — pinned 条目的唯一打断面；同款 hairline/raised/mono 词汇，
          行动链接只收 console 相对路径（announcementActionPath 已过滤）。 */
```
