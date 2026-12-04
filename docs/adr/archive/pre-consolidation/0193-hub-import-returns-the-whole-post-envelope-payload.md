---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0193-hub-import-returns-the-whole-post-envelope-payload.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 29fcc9e67421a7d231e554f3f0ae8d1da05905d79745d99791088f98f497bd71
---

# Frontend ADR-0193: Hub import returns the whole post-envelope payload

## Context

The hub-import fetcher and tests rely on envelope-only peeling.

## Decision

Return model, version, detection, hub metadata, file lists, byte counts, and duration as one HubImportResult.

## Consequences

No import-card sibling can be dropped by a singleton heuristic.

See [archived source comments](archive/source-comments/0193-hub-import-returns-the-whole-post-envelope-payload.md).
