---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0380-optional-project-attribution-is-omitted-when-blank.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 701db82d0451d59d284c900ef0c391a131ff3fcc4b82aed61d2976bdef48fd8b
---

# Frontend ADR-0380: Optional project attribution is omitted when blank

## Context

Evaluation and training creation share an optional project attribution field.

## Decision

Include projectId only when a project is actually selected; blank form state must not be serialized as an empty attribution.

## Consequences

Jobs remain correctly unscoped by default and no invalid empty identifier reaches the backend.

See [archived source comments](archive/source-comments/0380-optional-project-attribution-is-omitted-when-blank.md).
