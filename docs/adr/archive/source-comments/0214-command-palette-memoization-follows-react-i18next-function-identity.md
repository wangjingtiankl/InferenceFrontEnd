---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0214-command-palette-memoization-follows-react-i18next-function-identity.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1042ad56499d034d3ea93395094b70bde944efa1ed044adf28701e5a0cdec18d
---

# Frontend ADR-0214: Command palette memoization follows react-i18next function identity

## Context

Palette labels are derived from translated navigation and entity data.

## Decision

Keep tr as a type assertion rather than a wrapper. Depend on tr/t, which react-i18next rebinds on languageChanged; i18n.language is redundant.

## Consequences

Language switches recompute labels without a second trigger or stale memo.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/CommandPalette.tsx:48`, `src/components/CommandPalette.tsx:95`, `src/components/CommandPalette.tsx:96`, `src/components/CommandPalette.tsx:97`, `src/components/CommandPalette.tsx:145`, `src/components/CommandPalette.tsx:146`, `src/components/CommandPalette.tsx:147`

```text
/** A type assertion, not a wrapper — `tr === t` at runtime. react-i18next
   *  rebinds `t` on `languageChanged`, so a memo that depends on `tr` follows
   *  the language. */
// `tr` IS `t` at runtime (a type assertion, not a wrapper), and react-i18next
// swaps `t` for a new one on `languageChanged` — so `[tr]` is what makes the
// labels follow the language. `i18n.language` was redundant on top of it.
// `t` is a new function on every `languageChanged` (react-i18next rebinds it),
// so the labels follow the language through `t` alone — `i18n.language` was
// a second, redundant trigger for the same recompute.
```
