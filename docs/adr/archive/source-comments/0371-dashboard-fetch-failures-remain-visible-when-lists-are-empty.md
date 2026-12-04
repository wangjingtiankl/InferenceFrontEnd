---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0371-dashboard-fetch-failures-remain-visible-when-lists-are-empty.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1ea50a2367ed6b3d1166fbac530ecf1eaf1217a345005fe76c31a5da44fb9989
---

# Frontend ADR-0371: Dashboard fetch failures remain visible when lists are empty

## Context

GlanceGrid and UpdatesSection conditionally render sections while their query hooks may fail.

## Decision

Keep error and retry UI visible even when the corresponding list is empty; an empty list must not be rendered as a healthy no-data state.

## Consequences

Users can diagnose and retry backend failures instead of mistaking a failed fetch for genuine inactivity.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/dashboard/GlanceGrid.tsx:48`, `src/pages/dashboard/GlanceGrid.tsx:49`, `src/pages/dashboard/GlanceGrid.tsx:151`

```text
// org 一旦有活动数据或任一数据源报错就置顶 —— 即便部署/任务已清空也要渲染，
// 面板缺席会让限额/余额的入口和重试无处可点。
// 计量条失败不能只静默缺席 —— 与本页其他错误行同款 errorChip + retry
```

### `src/pages/dashboard/UpdatesSection.tsx:19`, `src/pages/dashboard/UpdatesSection.tsx:20`

```text
// 空列表整区隐藏：公告不是"本该有但为空"的资源，没有空态引导语义；
// 错误位走本页 errorChip 惯例。
```
