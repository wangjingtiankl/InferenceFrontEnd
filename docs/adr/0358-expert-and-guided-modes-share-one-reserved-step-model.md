---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0358: Expert and guided modes share one reserved step model

## Context

The wizard supports a guided accordion and an expert view with different interaction density.

## Decision

Render the same StepShell content in both modes; expert mode expands it and removes accordion gating.

## Consequences

The two modes cannot drift into different step content or validation models.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/DeployWizardSteps.tsx:46`, `src/pages/deployments/DeployWizardSteps.tsx:47`

```text
// 专家模式 — 同一套 StepShell 内容全部展开，去掉折叠交互与步骤门控；
// 向导模式 — 标准手风琴，一次只展开当前步。内容模型唯一，交互双态。
```
