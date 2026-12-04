---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0283-decorative-state-colors-use-theme-aware-solid-role-tokens.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3c18012f5091b37922236186d814d6f14cfb0498e7dac1e20c9feb83151a8c7a
---

# Frontend ADR-0283: Decorative state colors use theme-aware solid role tokens

## Context

Charts and legend dots need badge semantics but cannot reuse text classes.

## Decision

Resolve decorative fills to -solid CSS role tokens instead of duplicating literals.

## Consequences

Inline chart colors follow the active theme and stay aligned with badges.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ui/badge.tsx:37`, `src/components/ui/badge.tsx:38`

```text
// Decorative state fills (chart bars, legend dots) — resolve to the -solid role
// tokens so inline styles track the theme (no duplicate literals).
```
