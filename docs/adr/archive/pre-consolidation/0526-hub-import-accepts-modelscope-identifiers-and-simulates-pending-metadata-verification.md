---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0526-hub-import-accepts-modelscope-identifiers-and-simulates-pending-metadata-verification.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 22f688bbce8b0d713f3f786c2d9c47ce5aec908bdca30ab01456d878743e8c8b
---

# Frontend ADR-0526: Hub import accepts ModelScope identifiers and simulates pending metadata verification

## Context

Weights stay hub-referenced with no pin; real import verifies metadata.

## Decision

Accept full ModelScope URL or namespace/name id. Fixed delay replaces hash verification for deterministic pending UI.

## Consequences

Import is testable without network work and does not pretend to pin weights.

See [archived source comments](archive/source-comments/0526-hub-import-accepts-modelscope-identifiers-and-simulates-pending-metadata-verification.md).
