---
status: accepted
date: 2026-11-28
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
