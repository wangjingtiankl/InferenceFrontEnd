---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0279-unread-badge-shares-the-notifications-query-and-reads-the-server-total.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3e511e496245e4eb1ae06628ca842207307e495b58da13a648e3cd7eae753fed
---

# Frontend ADR-0279: Unread badge shares the notifications query and reads the server total

## Context

The badge and notifications page should not maintain separate unread-cache views.

## Decision

Use the same unread key and parameters, read unreadTotal rather than estimating from page one, and skip without an org.

## Consequences

The badge reflects organization-wide unread count and benefits from the existing cache.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/layout/TopBar.tsx:67`, `src/components/layout/TopBar.tsx:68`, `src/components/layout/TopBar.tsx:69`

```text
// 顶栏铃铛的未读角标 — 用 status:'unread' 与 /notifications 的「未读」筛选同 key 同参数，
// 缓存合一；角标数字读服务端 unreadTotal（read_at IS NULL 的组织级未读总数，
// 不受 status/cursor 影响），不再用第一页的窗口估计；useOrgQuery 在无组织时不取数。
```
