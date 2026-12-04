---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0286-irreversible-confirmation-copy-must-survive-translation-gaps.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d550cbce5df7cbc4e13286e1534c75eaca83d2f94061eeace62c083de1d3af69
---

# Frontend ADR-0286: Irreversible confirmation copy must survive translation gaps

## Context

Confirmation is a last security gate before destructive operations.

## Decision

Treat action copy as protocol: use stable English fallback even when the translated name or cancel label is missing.

## Consequences

Users still see the exact operation and a cancel option rather than a blank or ambiguous destructive button.

See [archived source comments](archive/source-comments/0286-irreversible-confirmation-copy-must-survive-translation-gaps.md).
