---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0361-deployment-counts-use-org-wide-probes-with-page-fallback.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ed7c62f7da3214a2599e5a24a74299581786a70d41848fa75ee53e872639a7fb
---

# Frontend ADR-0361: Deployment counts use org-wide probes with page fallback

## Context

The list endpoint serves only the first page, so page rows cannot represent organization-wide state counts. Probe queries need independent cache keys but shared invalidation.

## Decision

Read header count from list total, read per-state counts from limit-one probes, fall back to visible rows until probes arrive or the list fails, and keep probe keys under the list prefix in the shared probe hook.

## Consequences

Off-page deployments remain counted without a first-frame zero flash, and one invalidation refreshes both list and probes.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/useDeploymentsList.test.tsx:1`, `src/pages/deployments/useDeploymentsList.test.tsx:2`, `src/pages/deployments/useDeploymentsList.test.tsx:3`, `src/pages/deployments/useDeploymentsList.test.tsx:4`, `src/pages/deployments/useDeploymentsList.test.tsx:5`, `src/pages/deployments/useDeploymentsList.test.tsx:182`

```text
// 部署列表的分态计数守卫 —— #34 的原 bug：状态图上的每个数字只数当前页（药丸只数
// 当前页），页外的部署一个都看不见。这个 suite 钉住三件事：
//   1. 分态计数取的是探针的 total（组织级真数），不是当前页的行数；
//   2. 探针未落地前退回页内行数（首帧不闪 0）；
//   3. 页头徽章的 count 是列表 wire 的 total（组织级），不是页内行数。
// …while staying UNDER the list prefix, so one invalidation refreshes both.
```

### `src/pages/deployments/useDeploymentsList.ts:28`, `src/pages/deployments/useDeploymentsList.ts:29`, `src/pages/deployments/useDeploymentsList.ts:30`, `src/pages/deployments/useDeploymentsList.ts:33`, `src/pages/deployments/useDeploymentsList.ts:34`, `src/pages/deployments/useDeploymentsList.ts:35`

```text
// The page-header badge reads the wire `total` — the org-wide count, not the
// page's row count (the list serves the first N rows only). A list that
// failed falls back to the rows on screen.
// The per-state probe block (probes + poll policy + page fallback + the
// isPolling gate) is shared with the training jobs list —
// src/components/useStateCountProbes.ts owns it.
```
