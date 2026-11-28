---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0157: Hand refinements are limited to known schema looseness

## Context

The type policy and divergence notes in src/types/api.ts.

## Decision

Keep a hand-written shape only where the generated schema is structurally looser than the console or omits an established wire fact, and document each divergence.

## Consequences

The console can type real wire guarantees without silently inventing fields or editing generated OpenAPI artifacts.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:12`, `src/types/api.ts:13`, `src/types/api.ts:14`, `src/types/api.ts:15`, `src/types/api.ts:16`

```text
// Types below alias the generated contract (src/types/openapi.d.ts) wherever a
// true counterpart exists. Where the generated schema is structurally looser
// than the console requires — optional fields the UI dereferences, `never`-valued
// Records, or missing ADR-0026/ADR-0027 fields — the hand-written shape is kept
// with a one-line divergence note.
```
