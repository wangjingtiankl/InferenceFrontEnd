---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0286-irreversible-confirmation-copy-must-survive-translation-gaps.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b73bf90d035ee3661fe4c2179d78beb2417745e89e971601b5b7020bce2a0829
---

# Frontend ADR-0286: Irreversible confirmation copy must survive translation gaps

## Context

Confirmation is a last security gate before destructive operations.

## Decision

Treat action copy as protocol: use stable English fallback even when the translated name or cancel label is missing.

## Consequences

Users still see the exact operation and a cancel option rather than a blank or ambiguous destructive button.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ui/confirm-dialog.tsx:10`, `src/components/ui/confirm-dialog.tsx:19`, `src/components/ui/confirm-dialog.tsx:21`, `src/components/ui/confirm-dialog.tsx:23`, `src/components/ui/confirm-dialog.tsx:26`

```text
/**
 * The typed tokens the irreversible actions ask for.
 *
 * Locale-INDEPENDENT on purpose: the token is a verb the operator has to
 * MEAN, not a sentence — the same token works in both languages, so the
 * muscle memory survives a locale switch and a runbook screenshot stays
 * valid.
 */
/** Revoking a key breaks live traffic immediately; there is no restore. */
/** Cancelling a training job burns the compute it already spent. */
/** Releasing an endpoint is terminal: it stops serving, its capacity is
   *  recycled, and the only way back is a new purchase (gh #79). */
/** Soft-deleting a model removes it from every list and picker. The backend
   *  keeps the row, but the platform publishes no restore route, so from the
   *  console the only way back is to register the model again. */
```
