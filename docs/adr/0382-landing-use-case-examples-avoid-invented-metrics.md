---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0382: Landing use-case examples avoid invented metrics

## Context

UseCaseDirectory presents concrete example workflows and outcome copy.

## Decision

Use recognizable role and workflow examples without adding unverified performance or savings figures.

## Consequences

The landing page stays specific without making unsupported quantitative claims.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/UseCaseDirectory.tsx:156`

```text
/* 示例输入 → 示例输出 — 两行同框，只演示行为口径（不带指标），输入行以底边线分隔 */
```
