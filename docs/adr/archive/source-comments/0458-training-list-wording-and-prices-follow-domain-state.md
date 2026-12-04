---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0458-training-list-wording-and-prices-follow-domain-state.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: be3aaa31746e824e37236e9d27f2c308b72bd01936573d03fb43bb477e2742b5
---

# Frontend ADR-0458: Training list wording and prices follow domain state

## Context

JobList displays method/state wording and historical price information.

## Decision

Use domain-specific labels for current and historical jobs and retain historical price semantics rather than rewriting old rows to current pricing.

## Consequences

Users can distinguish job states and understand why older rows show different terms.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/training/JobList.tsx:135`

```text
// 训练域状态词（failed → 训练失败，与部署域「未就绪」区分）；错误原因已在行尾展示
```
