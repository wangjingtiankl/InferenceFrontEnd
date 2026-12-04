---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0218-copyable-identifiers-use-one-explicit-truncation-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e662acd706330c5312b4e135c6bac148a927e2ae036d47aa92352be47d50d3f9
---

# Frontend ADR-0218: Copyable identifiers use one explicit truncation contract

## Context

Long deployment, evaluator, and version identifiers must remain recognizable in constrained UI.

## Decision

Use an ellipsis for head truncation, preserve head and tail for middle truncation, and always expose the complete value in the title.

## Consequences

Users can distinguish partial identifiers without mistaking them for complete values.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/CopyableId.tsx:24`, `src/components/CopyableId.tsx:25`

```text
// 截断统一规则：head 截断补「…」明示（避免 dep_llam/evr_judg 式词中硬截读作完整词），
// middle 模式自带 head…tail；title 始终全量
```
