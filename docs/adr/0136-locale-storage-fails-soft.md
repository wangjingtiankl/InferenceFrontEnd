---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0136: Locale storage fails soft

## Context

Initial locale resolution and locale synchronization catch localStorage failures.

## Decision

Treat unavailable storage, including SSR and private-mode failures, as a missing preference rather than a startup or rendering error.

## Consequences

The application still resolves a navigator or fallback locale when persistence is unavailable.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/i18n/config.ts:15`

```text
// ignore storage errors (e.g. SSR, private mode)
```

### `src/stores/locale.ts:22`

```text
// ignore
```
