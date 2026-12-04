---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0373-workflow-readiness-depends-on-all-required-upstream-facts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 558247b810d0ab25d83350f7eb97f669d8659f84c8fbe267c0ad9920cff415bf
---

# Frontend ADR-0373: Workflow readiness depends on all required upstream facts

## Context

WorkflowGrid combines hub and source-version readiness into workflow availability.

## Decision

Expose readiness only when all required upstream records and assets are available; upstream absence remains a blocked state rather than an inferred success.

## Consequences

Workflow actions cannot claim readiness on partial data and failures remain tied to the missing upstream resource.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/dashboard/WorkflowGrid.tsx:46`, `src/pages/dashboard/WorkflowGrid.tsx:47`, `src/pages/dashboard/WorkflowGrid.tsx:48`, `src/pages/dashboard/WorkflowGrid.tsx:49`, `src/pages/dashboard/WorkflowGrid.tsx:204`

```text
// ① models —— 生命周期真正的第一步是导入模型（ModelScope 链接导入在模型页完成，ADR-0045）。
// 就绪 = 存在训练/部署可用的版本：lifecycleState==='available' 即权重可达
// （ADR-0051：hub 权重常驻 hub、部署时直读，没有 Pin 中间态）。
// 模型壳（无版本）→ 待上传；其余（校验中/失败/弃用）→ 无可用版本。
// ⑥ playground —— 依赖上游部署：失败时本步是被阻塞（⑤已报警），不再渲染第二个红色失败徽
```
