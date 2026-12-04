---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0368-clipboard-feedback-follows-the-actual-copy-result.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f73acc18adfe20a2a822b987bbc341c5563fde9e70e6db49d012477ec50a31ff
---

# Frontend ADR-0368: Clipboard feedback follows the actual copy result

## Context

KeyListSection copies the plaintext key and exposes feedback next to the masked value.

## Decision

Show copied feedback only after the clipboard promise resolves successfully; do not announce success optimistically.

## Consequences

Denied clipboard access remains visibly uncopied, preventing users from believing a secret was placed on the clipboard.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/api-keys/KeyListSection.tsx:91`, `src/pages/api-keys/KeyListSection.tsx:92`

```text
// Single clipboard entry point (unwrap.copyText) — the copied badge and the
// toast follow the copy's actual result; a failure never swallows silently.
```
