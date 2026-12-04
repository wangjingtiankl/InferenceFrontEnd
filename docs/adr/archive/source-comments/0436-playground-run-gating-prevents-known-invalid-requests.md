---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0436-playground-run-gating-prevents-known-invalid-requests.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 88cf087d670ba5700c998123c13bbe130f70498663274cad43109098d896168d
---

# Frontend ADR-0436: Playground run gating prevents known-invalid requests

## Context

ConfigCard determines when the Run action may submit inference.

## Decision

Disable Run until required configuration is valid and no known deployment or form blocker exists.

## Consequences

The client avoids requests that can only fail and reserves server errors for genuine runtime conditions.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/playground/ConfigCard.tsx:144`, `src/pages/playground/ConfigCard.tsx:145`

```text
// run gating — no usable/selected deployment means the request can only fail;
// disabled + inline hint beats a clickable button that errors after the fact.
```
