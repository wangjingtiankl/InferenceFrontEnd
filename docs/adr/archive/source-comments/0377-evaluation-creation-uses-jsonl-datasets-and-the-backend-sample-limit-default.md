---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0377-evaluation-creation-uses-jsonl-datasets-and-the-backend-sample-limit-default.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d6551f21b85158b10e23be284bebf12213011ddf99728712cc69e6352bce3e1a
---

# Frontend ADR-0377: Evaluation creation uses JSONL datasets and the backend sample-limit default

## Context

EvalCreatePanel and useEvalCreate submit an evaluation job and build its dataset controls.

## Decision

Accept JSONL datasets only. Omit a blank positive sample limit so the backend default maxExamples of 200 applies instead of sending a guessed value.

## Consequences

Wire requests match the backend contract, users see the effective default, and malformed non-JSONL sources cannot be submitted.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/eval/EvalCreatePanel.tsx:267`

```text
/* 样本上限 — 可选，留空取后端默认；从打分区挪入数据集步（仍是 #eval-limit） */
```

### `src/pages/eval/useEvalCreate.ts:15`, `src/pages/eval/useEvalCreate.ts:137`

```text
// Backend eval.maxExamples default (frontend-contract.md §7.6)
// 评测集只接受 jsonl（§7.6）— 其余格式禁选并提示
```
