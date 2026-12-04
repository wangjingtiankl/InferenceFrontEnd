---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0285-confirmation-reset-is-tested-at-assignment-time-not-only-after-effects.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1c81ca29f3b6d97cc7c1c0acbd88d289fc087c88bdf5feb305140f641c38ab6e
---

# Frontend ADR-0285: Confirmation reset is tested at assignment time, not only after effects

## Context

A passive reset can briefly commit a reopened dialog with the old token and enabled button.

## Decision

Observe every value assigned across close/reopen and reject any assignment of the previous token.

## Consequences

Tier 3 never has one committed frame with stale authorization.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ui/confirm-dialog.test.tsx:234`, `src/components/ui/confirm-dialog.test.tsx:235`, `src/components/ui/confirm-dialog.test.tsx:236`

```text
// Watch every value the reopen ASSIGNS to an input. A reset that runs in
// a passive effect would first commit the dialog with the old token in
// the field — the confirm button enabled — and only then clear it.
```
