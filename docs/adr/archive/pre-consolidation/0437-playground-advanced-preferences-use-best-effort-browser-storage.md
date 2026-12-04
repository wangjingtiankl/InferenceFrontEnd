---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0437-playground-advanced-preferences-use-best-effort-browser-storage.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 08c9e798b7e11cc9717603c546ba3d5650d3231f778c12c5c3b21ac96ba2b276
---

# Frontend ADR-0437: Playground advanced preferences use best-effort browser storage

## Context

ConfigCard and useJobForm persist disclosure or control preferences locally.

## Decision

Treat localStorage writes as best-effort: catch storage failures and continue with in-memory defaults because privacy modes or quota limits can make persistence unavailable.

## Consequences

A blocked storage API does not break the form or Playground; the preference simply is not retained.

See [archived source comments](archive/source-comments/0437-playground-advanced-preferences-use-best-effort-browser-storage.md).
