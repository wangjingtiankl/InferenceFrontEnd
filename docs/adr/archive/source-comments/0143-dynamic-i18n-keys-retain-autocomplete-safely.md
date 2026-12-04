---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0143-dynamic-i18n-keys-retain-autocomplete-safely.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d16ca948a352048c037eb66588fcbbf6a5dac7d90cba31086549aabdc1e0a6d5
---

# Frontend ADR-0143: Dynamic i18n keys retain autocomplete safely

## Context

The i18next module augmentation in src/i18n/types.d.ts.

## Decision

Allow dynamic keys while preserving known-key autocomplete, enforce strict runtime checks in tests, and keep export {} so the declaration augments rather than replaces i18next.

## Consequences

Dynamic runtime keys remain usable without disabling editor completion or replacing the upstream module types.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/i18n/types.d.ts:1`, `src/i18n/types.d.ts:2`, `src/i18n/types.d.ts:3`, `src/i18n/types.d.ts:4`

```text
// Allow dynamic keys (NAV_ITEMS, derivedVersion etc.) while keeping autocomplete for known keys.
// Strict key checking is enforced via locale.test parity, not TS, to support runtime defaultValue fallbacks.
// `export {}` keeps this file a module — without it `declare module 'i18next'` would
// REPLACE the module instead of augmenting it.
```
