---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0284-confirmation-tests-preserve-real-i18n-and-use-the-native-input-setter.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 37b6111221680a81a9d3a9129a3e3be122b9e4f4470faadb8cd482f9e1c296bb
---

# Frontend ADR-0284: Confirmation tests preserve real i18n and use the native input setter

## Context

The suite must assert selected copy keys and trigger React synthetic input change.

## Decision

Stub only useTranslation while keeping the real module, and set values through the native prototype setter.

## Consequences

Assertions identify chosen keys and token tests exercise the browser event path.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ui/confirm-dialog.test.tsx:21`, `src/components/ui/confirm-dialog.test.tsx:22`, `src/components/ui/confirm-dialog.test.tsx:23`, `src/components/ui/confirm-dialog.test.tsx:87`

```text
// The real module stays real; only the hook is stubbed to mark keys, so an
// assertion names the copy the console picked (src/pages/deploy-cta-target.test.tsx
// uses the same convention).
/** React tracks the input value itself — set it through the native setter so
 *  the synthetic onChange fires. */
```
