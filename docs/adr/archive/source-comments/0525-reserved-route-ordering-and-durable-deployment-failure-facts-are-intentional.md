---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0525-reserved-route-ordering-and-durable-deployment-failure-facts-are-intentional.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 35836c70410c24caeac218f6fef5ab61539d756e76f1d943d1ca33c9291d96ca
---

# Frontend ADR-0525: Reserved route ordering and durable deployment failure facts are intentional

## Context

Router takes first match; production DELETE hard-deletes the row.

## Decision

Static reserved routes precede parameterized routes. Failure facts live separately and survive deletion; timeline combines state/events. DELETE transitions failed, snapshots before clean-state overwrite, preserves original failedAt, then appends deleted event.

## Consequences

Reserved paths are not shadowed and deletion leaves accurate ordered history.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/deployments.ts:223`, `mock/handlers/registry/deployments.ts:224`, `mock/handlers/registry/deployments.ts:225`, `mock/handlers/registry/deployments.ts:226`, `mock/handlers/registry/deployments.ts:231`, `mock/handlers/registry/deployments.ts:232`, `mock/handlers/registry/deployments.ts:263`, `mock/handlers/registry/deployments.ts:264`, `mock/handlers/registry/deployments.ts:321`, `mock/handlers/registry/deployments.ts:322`, `mock/handlers/registry/deployments.ts:323`, `mock/handlers/registry/deployments.ts:327`, `mock/handlers/registry/deployments.ts:328`

```text
// ── Reserved (ADR-0052 / #47) — quote → handle → purchase → renew.
// Spread BEFORE the `/deployments/:deploymentId` routes: the router takes
// the FIRST match, so the static reserved paths must win over the
// parameterised one.
// Durable failure face (gh #303). This reads a separate fact store because
// the backend DELETE hard-deletes the deployment row itself.
// GET /deployments/:deploymentId/timeline — bring-up/failure record:
// row state + persisted lifecycle events (outbox mirror on the row).
// Contract §6.1: DELETE → failed (releases nodes); replacement must be created new.
// Snapshot the durable failure fact before the transition overwrites a
// clean row's state; failedAt stays the original failure's timestamp.
// `deployments.deployment.deleted` — emitted after the failed transition
// in the real service; appended after setDeploymentState for the same order.
```
