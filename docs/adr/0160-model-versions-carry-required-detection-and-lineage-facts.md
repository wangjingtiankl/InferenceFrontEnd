---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0160: Model versions carry required detection and lineage facts

## Context

ModelVersion refines generated optionality for detectionResult and lineageType.

## Decision

Require the detection and lineage fields used by the console while aliasing the provenance fields now present in the spec.

## Consequences

Version tables can render inherited detection and lineage without unchecked optional reads.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:46`, `src/types/api.ts:47`, `src/types/api.ts:48`

```text
// Hand-written: generated ModelVersion marks detectionResult/lineageType
// optional (+nullable) where the console requires them; the ADR-0026
// provenance fields (source/hubRef) do exist in the spec now.
```
