---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0442: Playground mock key construction stays injectable

## Context

shared.ts exposes a mock API-key helper used by the local demo environment.

## Decision

Keep mock key construction in a named injectable helper rather than scattering demo credentials through request code.

## Consequences

Tests and the mock environment can supply deterministic credentials without production paths depending on demo values.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/playground/shared.ts:1`

```text
// Injected by vite.config.ts define — seeded demo gateway key when VITE_MOCK is on ('' otherwise).
```
