---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0174: API key wire shape preserves the one-time secret

## Context

Framework API key types mirror the vendored module.

## Decision

Use keyPrefix rather than a prefix alias and return exactly key, keyId, and keyPrefix on creation.

## Consequences

The one-time plaintext secret is not confused with the display prefix or an invented response field.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:304`, `src/types/api.ts:305`

```text
// Wire parity with @saaskit/module-api-keys: list rows carry keyPrefix (no
// `prefix` alias); create answers exactly {key, keyId, keyPrefix} — plaintext once.
```
