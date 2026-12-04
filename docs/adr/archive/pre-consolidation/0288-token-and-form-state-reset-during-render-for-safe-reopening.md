---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0288-token-and-form-state-reset-during-render-for-safe-reopening.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6e1658ec35caecaf5622ad1511ed93e615c77291441fa88f5834625e19b20616
---

# Frontend ADR-0288: Token and form state reset during render for safe reopening

## Context

Reusing the dialog for a different action can expose stale authorization for one commit.

## Decision

Track the committed action identity and reset token, disabled, and expanded state before returning JSX when it changes.

## Consequences

Each new action starts from a clean gate without waiting for an effect.

See [archived source comments](archive/source-comments/0288-token-and-form-state-reset-during-render-for-safe-reopening.md).
