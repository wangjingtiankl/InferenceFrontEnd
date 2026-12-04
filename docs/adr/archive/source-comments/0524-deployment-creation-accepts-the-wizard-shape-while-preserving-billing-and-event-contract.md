---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0524-deployment-creation-accepts-the-wizard-shape-while-preserving-billing-and-event-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d54ea83b3fff447e829cf1e2a32d77d00b75f6ad74cce253613f496c572e9161
---

# Frontend ADR-0524: Deployment creation accepts the wizard shape while preserving billing and event contracts

## Context

Backend requires full plan; wizard sends flattened GPU fields; project attribution is optional.

## Decision

Accept full plan or flattened gpuType/gpuCount and use shared project gate. Metered rows are metered, unpinned, unreserved and promise-free. Creation emits the model/version-derived created event.

## Consequences

Wizard works without changing row defaults and timeline payload matches production.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/deployments.ts:168`, `mock/handlers/registry/deployments.ts:169`, `mock/handlers/registry/deployments.ts:178`, `mock/handlers/registry/deployments.ts:201`, `mock/handlers/registry/deployments.ts:202`, `mock/handlers/registry/deployments.ts:206`, `mock/handlers/registry/deployments.ts:207`, `mock/handlers/registry/deployments.ts:211`, `mock/handlers/registry/deployments.ts:212`

```text
// Backend requires the full `plan`; the console wizard sends flattened
// gpuType/gpuCount — accept both.
// gh #199 — optional client-project attribution (404 foreign / 409 archived).
// ADR-0041 billing surface — required on every wire row (backend
// deploymentSchema): paygo creates land metered, unpinned, unreserved.
// ADR-0052 (#47) — a metered row promises nothing: no declared spec,
// no package term. The console never invents a promise for it.
// `deployments.deployment.created` — emitted at row creation; cause
// mirrors the real payload-derived `model <id> (<versionId>)`.
```
