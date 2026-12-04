---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0161-model-provenance-has-explicit-wire-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b8e937a20a38034548d98a29ad2df5121d50ef72bd1a55f67d337da791848d8a
---

# Frontend ADR-0161: Model provenance has explicit wire semantics

## Context

ModelVersion provenance, lineage nullability, and hub identity fields.

## Decision

Preserve nullable lineage for plain uploads, default provenance to upload, and encode hub identity as repoId@revision.

## Consequences

The UI can distinguish imported and uploaded versions without guessing from absent fields.

See [archived source comments](archive/source-comments/0161-model-provenance-has-explicit-wire-semantics.md).
