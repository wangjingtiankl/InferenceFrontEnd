---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0215-command-palette-searches-the-white-labelled-deployment-promise.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7b2fe66090ef9cdfe8cc4c55cb97e9e0703c586340bd9c85e1c62252489387fa
---

# Frontend ADR-0215: Command palette searches the white-labelled deployment promise

## Context

Reserved deployment rows no longer expose machine identity.

## Decision

Search deployment identity and user-visible promise fields, never a retired GPU/card field.

## Consequences

The palette cannot resurrect machine details that the product surface deliberately hides.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/CommandPalette.tsx:124`, `src/components/CommandPalette.tsx:125`

```text
// ADR-0052 / #47: a deployment row names no machine any more — the
// palette searches the identity and the promise, not the card behind it.
```
