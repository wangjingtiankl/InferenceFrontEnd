---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0543-cross-org-not-found-and-active-project-attribution-share-one-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f419131efbc8e7a341303a28a4a412f874686f5fc80aba410f26ff249391c260
---

# Frontend ADR-0543: Cross-org not-found and active-project attribution share one contract

## Context

Resource helpers hide foreign rows and unify attribution.

## Decision

Cross-org uses missing-row 404. Active project is 404 for missing/foreign, 409 archived, otherwise returned for stamping; null means response already written.

## Consequences

Attribution cannot cross orgs or target archived projects.

See [archived source comments](archive/source-comments/0543-cross-org-not-found-and-active-project-attribution-share-one-contract.md).
