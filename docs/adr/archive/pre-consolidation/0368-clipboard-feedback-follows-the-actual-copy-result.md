---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0368-clipboard-feedback-follows-the-actual-copy-result.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c433c1b7b22afd0e3bac9aefa2a1050334d47f0ef67c731daf9dccddd904ac22
---

# Frontend ADR-0368: Clipboard feedback follows the actual copy result

## Context

KeyListSection copies the plaintext key and exposes feedback next to the masked value.

## Decision

Show copied feedback only after the clipboard promise resolves successfully; do not announce success optimistically.

## Consequences

Denied clipboard access remains visibly uncopied, preventing users from believing a secret was placed on the clipboard.

See [archived source comments](archive/source-comments/0368-clipboard-feedback-follows-the-actual-copy-result.md).
