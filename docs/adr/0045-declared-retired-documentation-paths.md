---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0045: Declared-retired documentation paths

## Context

A document may intentionally name a deleted module as history or retirement.

## Decision

Allow paths-retired declarations matched by basename/suffix so intentional names report as declared facts.

## Consequences

The exemption must be explicit; undeclared missing paths retain their normal severity and ambiguity still needs resolution.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/check-docs.mjs:99`, `scripts/check-docs.mjs:100`, `scripts/check-docs.mjs:101`, `scripts/check-docs.mjs:102`

```text
// A doc may NAME a path that no longer exists — a retired module, a file a
// rewrite deleted. It declares them here, so "not found" is a fact the doc
// already states rather than a pointer that rots. Matched by basename, so
// `src/lib/reservedPackages.ts` and `reservedPackages.ts` both land.
```
