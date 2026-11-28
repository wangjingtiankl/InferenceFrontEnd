---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0490: Audit date-time filters compare instants rather than text

## Context

Offsets and bare days make lexicographic order unsafe.

## Decision

Parse after and before before comparing createdAt.

## Consequences

Equivalent instants filter consistently.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/core/audit.ts:94`, `mock/handlers/core/audit.ts:95`, `mock/handlers/core/audit.ts:96`

```text
// `after` / `before` are INSTANTS, not strings: the wire's `format:
// date-time` permits an offset (`+08:00`) or a bare day, so compare the
// parsed instants rather than the lexicographic order of the two texts.
```
