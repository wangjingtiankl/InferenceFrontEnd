---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0288-token-and-form-state-reset-during-render-for-safe-reopening.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bea9c37c01d56ac873c8ea29aff5c85b1874278de325270b5f62f3ffbd50729c
---

# Frontend ADR-0288: Token and form state reset during render for safe reopening

## Context

Reusing the dialog for a different action can expose stale authorization for one commit.

## Decision

Track the committed action identity and reset token, disabled, and expanded state before returning JSX when it changes.

## Consequences

Each new action starts from a clean gate without waiting for an effect.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ui/confirm-dialog.tsx:92`, `src/components/ui/confirm-dialog.tsx:93`, `src/components/ui/confirm-dialog.tsx:94`, `src/components/ui/confirm-dialog.tsx:95`, `src/components/ui/confirm-dialog.tsx:96`, `src/components/ui/confirm-dialog.tsx:97`, `src/components/ui/confirm-dialog.tsx:98`

```text
// The token gate resets every time the dialog opens — a phrase typed for
// one action must never carry over to the next. The reset happens DURING
// the render that opens the dialog (React's "adjust state when a prop
// changes" pattern): a passive effect would let the reopen commit once
// with the old token still in the field and the confirm button already
// enabled. The gate is the token itself, so a different token mid-dialog
// resets it too.
```
