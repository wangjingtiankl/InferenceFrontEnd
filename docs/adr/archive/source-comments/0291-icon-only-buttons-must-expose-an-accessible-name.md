---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0291-icon-only-buttons-must-expose-an-accessible-name.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9549930cf4fd54d09f1b508c8b8d2e16f4e10da2143d71866bc830fd14848808
---

# Frontend ADR-0291: Icon-only buttons must expose an accessible name

## Context

The shared icon-button is used in dense toolbars.

## Decision

Require a human-readable aria-label so icon-only controls are announced.

## Consequences

All instances are identifiable without visible text.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ui/icon-button.tsx:11`

```text
/**
 * Icon-only button — requires an accessible name.
 * Enforces `aria-label` or `aria-labelledby` at the type level so a caller
 * cannot render an unlabeled icon button without a TypeScript error.
 */
```
