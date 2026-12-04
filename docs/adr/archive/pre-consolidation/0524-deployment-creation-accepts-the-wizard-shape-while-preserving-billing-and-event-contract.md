---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0524-deployment-creation-accepts-the-wizard-shape-while-preserving-billing-and-event-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4ba6cb05eeb689e18f5c275b8805d135b119530f1aa772e2decd1209591ad11a
---

# Frontend ADR-0524: Deployment creation accepts the wizard shape while preserving billing and event contracts

## Context

Backend requires full plan; wizard sends flattened GPU fields; project attribution is optional.

## Decision

Accept full plan or flattened gpuType/gpuCount and use shared project gate. Metered rows are metered, unpinned, unreserved and promise-free. Creation emits the model/version-derived created event.

## Consequences

Wizard works without changing row defaults and timeline payload matches production.

See [archived source comments](archive/source-comments/0524-deployment-creation-accepts-the-wizard-shape-while-preserving-billing-and-event-contract.md).
