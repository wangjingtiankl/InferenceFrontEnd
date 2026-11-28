---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0053: Token baseline format compatibility

## Context

The baseline reader must tolerate flat and nested category shapes while filtering known keys.

## Decision

Normalize both layouts and ignore unrelated keys.

## Consequences

Migrations remain backward-compatible and unknown keys cannot create new debt categories.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/check-tokens.mjs:94`

```text
// support both flat and nested formats
```
