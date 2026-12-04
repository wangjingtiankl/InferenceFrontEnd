---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0463-training-dataset-deep-links-only-move-the-form-forward.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 13cddcfe5b320b527ba8e56122930b9c87edc3e312602942f3e82b13be1a9d43
---

# Frontend ADR-0463: Training dataset deep links only move the form forward

## Context

useJobForm synchronizes an externally supplied dataset step into the wizard.

## Decision

Apply dataset deep links as forward-only transitions so stale navigation cannot erase a later valid selection.

## Consequences

Linked training flows can resume without resetting subsequent form state.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/training/useJobForm.ts:43`

```text
// 数据集行「用于训练」深链：/training?datasetId=… 预选数据集
```
