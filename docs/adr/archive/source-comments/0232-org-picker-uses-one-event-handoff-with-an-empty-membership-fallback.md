---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0232-org-picker-uses-one-event-handoff-with-an-empty-membership-fallback.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 094a73a52c53a22469b3647be96f368e981e031adcc84a17cf5697d1db0fd907
---

# Frontend ADR-0232: Org picker uses one event handoff with an empty-membership fallback

## Context

Page empty states need to open header organization UI without coupling to its implementation.

## Decision

Broadcast ORG_PICKER_EVENT, bring the sticky header into view, and fall back to the select when a real choice exists. TopBar opens create-org directly when membership is empty, including mobile.

## Consequences

Every no-org surface has a usable path to create or select an organization.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/layout/TopBar.tsx:53`, `src/components/layout/TopBar.tsx:54`, `src/components/layout/TopBar.tsx:55`, `src/components/layout/TopBar.tsx:116`, `src/components/layout/TopBar.tsx:131`

```text
// 页面内 CTA（OrgGuard 空态）经 OrgGuard.openOrgPicker() 广播此事件请求打开组织入口：
// membership 为空时 select 只有 disabled placeholder —— 直接展开创建组织表单；
// 有可选组织时聚焦/展开 header org select 的兜底动作收在 OrgGuard.openOrgPicker() 内。
// 无 membership 时 select 只剩 disabled placeholder —— 窄屏隐藏它给创建入口腾出视口内位置
/* membership 为空时移动端也露出创建入口 —— 否则手机端新用户无途径建组织 */
```

### `src/components/OrgGuard.tsx:11`, `src/components/OrgGuard.tsx:14`, `src/components/OrgGuard.tsx:29`

```text
/** Layout listens for this to expand its create-org form when membership is empty. */
/**
 * The one picker handoff: notify Layout's listener, bring the sticky header
 * into view, and fall back to focusing + opening the header org select when no
 * listener handled the event (only meaningful when there is a real choice).
 */
// picker unavailable — focus still applied
```
