---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0065-openapi-synchronization-and-public-filtering.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 956ecb3a50da256a6725fd1d24bef8cef6b3bf113fce04158c62e58384459b8e
---

# Frontend ADR-0065: OpenAPI synchronization and public filtering

## Context

The backend spec is authoritative, the root copy drives types, and the public spec must expose only the intended surface.

## Decision

Mirror backend bytes to root, filter public YAML/JSON to /api/v1/*, /health, /ready, bearer auth and transitive components, preserve order, place schemes under components, and compare regenerated artifacts in check mode.

## Consequences

Backend changes flow through one regeneration path; manual edits drift and check mode needs the backend or BACKEND_ROOT.

See [archived source comments](archive/source-comments/0065-openapi-synchronization-and-public-filtering.md).
