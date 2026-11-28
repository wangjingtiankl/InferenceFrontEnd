---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0148: Optimistic locale changes roll back as one unit

## Context

useLocale updates the store and DOM optimistically around i18next.changeLanguage.

## Decision

If the language change rejects, restore the previous store value, document language, and persisted preference when the change was user-initiated.

## Consequences

The visible DOM, Zustand state, storage, and i18next cannot disagree after a failed change.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/stores/locale.ts:27`, `src/stores/locale.ts:31`

```text
// optimistic update, revert on failure to stay in sync with i18next
// revert store + DOM (+ storage only when we persisted) to previous locale
```
