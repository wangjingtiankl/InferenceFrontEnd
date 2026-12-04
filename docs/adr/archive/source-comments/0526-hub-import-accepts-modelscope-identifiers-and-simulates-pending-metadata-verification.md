---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0526-hub-import-accepts-modelscope-identifiers-and-simulates-pending-metadata-verification.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2fd484e77a3f039274a4921b7a8dae92c2a8e8864301b4e2d23e6829d8eea71f
---

# Frontend ADR-0526: Hub import accepts ModelScope identifiers and simulates pending metadata verification

## Context

Weights stay hub-referenced with no pin; real import verifies metadata.

## Decision

Accept full ModelScope URL or namespace/name id. Fixed delay replaces hash verification for deterministic pending UI.

## Consequences

Import is testable without network work and does not pretend to pin weights.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/hubImport.ts:1`, `mock/handlers/registry/hubImport.ts:2`, `mock/handlers/registry/hubImport.ts:20`, `mock/handlers/registry/hubImport.ts:29`, `mock/handlers/registry/hubImport.ts:30`

```text
// Hub import (ADR-0026) — ModelScope source import (ADR-0051: weights stay
// hub-referenced, no pin step — the mock mirrors the backend's single route).
// Accept a full ModelScope URL or a bare `{ns}/{name}` repo id (service.parseHubSource).
// Real import lists the repo + hash-verifies metadata files (~30s); a fixed
// delay exercises the UI's pending states deterministically.
```
