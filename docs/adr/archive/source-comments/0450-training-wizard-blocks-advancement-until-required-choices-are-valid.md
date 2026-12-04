---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0450-training-wizard-blocks-advancement-until-required-choices-are-valid.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: abacd278f80aa832d5e7ac609f406070f5dec898ae04afc0e220ecb43b2e9213
---

# Frontend ADR-0450: Training wizard blocks advancement until required choices are valid

## Context

JobForm advances through base model, version, and dataset steps.

## Decision

Require a valid selection before advancing a step and keep step validation independent from submit-time mutation errors.

## Consequences

Users cannot skip required inputs and fixing a step does not clear unrelated server errors.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/training/JobForm.tsx:61`, `src/pages/training/JobForm.tsx:72`

```text
// 上游已提交值变化 → 下游失效；当前步若变得不可达，退回最深可达处（done 行仍可点回）
// 版本芯片选定即提交本步 → 自动进数据集步；高级里的手动输入不抢跳，只做失效回退
```
