---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0156-console-wire-aliases-follow-the-generated-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ee63a939dd9ff0b77171d99d02f0a68e8a2c729eb0e775a8f17c673c07c9059b
---

# Frontend ADR-0156: Console wire aliases follow the generated contract

## Context

The header of src/types/api.ts.

## Decision

Alias generated schemas where a true counterpart exists, keep backend Zod as the regeneration source, and use the shared lifecycle unions.

## Consequences

Generated contract changes propagate broadly without maintaining duplicate state vocabularies.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:2`, `src/types/api.ts:3`

```text
// Keep in sync with F:/InferenceAndTrain/docs/openapi.yaml — regeneration source is Zod in service.ts.
// Lifecycle state unions live in @/lib/states.ts (single source for pages + mock).
```
