---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0437-playground-advanced-preferences-use-best-effort-browser-storage.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 578c76032937e6dbc5da23b7adadefe964568fbeb91a408d68eb791fc3b45f04
---

# Frontend ADR-0437: Playground advanced preferences use best-effort browser storage

## Context

ConfigCard and useJobForm persist disclosure or control preferences locally.

## Decision

Treat localStorage writes as best-effort: catch storage failures and continue with in-memory defaults because privacy modes or quota limits can make persistence unavailable.

## Consequences

A blocked storage API does not break the form or Playground; the preference simply is not retained.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/playground/ConfigCard.tsx:121`

```text
// ignore quota
```

### `src/pages/training/useJobForm.ts:39`

```text
// ignore
```
