---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0431-version-cards-preserve-domain-labels-across-responsive-layouts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a1743108f7e76128a4e0e6da691607e29f0ed06d8fd84a38880855b27b4d66c8
---

# Frontend ADR-0431: Version cards preserve domain labels across responsive layouts

## Context

VersionsCard renders base, adapter, hub, and retrieval rows in a responsive table-like layout.

## Decision

Keep version labels and row metadata explicit, allow horizontal containment on narrow screens, and preserve distinct hub and adapter states rather than hiding them behind a generic status.

## Consequences

Users can identify lineage and availability without relying on color or a wide desktop viewport.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/model-detail/VersionsCard.tsx:23`, `src/pages/model-detail/VersionsCard.tsx:24`, `src/pages/model-detail/VersionsCard.tsx:52`, `src/pages/model-detail/VersionsCard.tsx:60`, `src/pages/model-detail/VersionsCard.tsx:79`

```text
// 'failed' has no version-domain mapping — humanStateLabel would fall back to
// the deployment-domain wording ('Deploy failed'), so label it explicitly.
// 手机端隐藏序号列 — 标签足以定位版本，给「部署」操作列让出首屏宽度
// 7rem 下限 — hub 徽章内容可换行；9rem 会把「部署」操作列挤出手机首屏
// <sm 收起 — 操作列本身编码了状态（可用→部署 / 校验中→脉冲），给徽章行让宽
```
