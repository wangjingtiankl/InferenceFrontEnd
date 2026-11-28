---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0164: Deployment timeline and failure are durable read models

## Context

Deployment timeline and failure types mirror persisted lifecycle facts.

## Decision

Keep failure absent when no failure exists and retain durable code/message after hard delete without container logs.

## Consequences

The console can explain bring-up and failure without pretending logs or nonexistent failure facts are available.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:124`, `src/types/api.ts:125`, `src/types/api.ts:126`, `src/types/api.ts:127`, `src/types/api.ts:130`, `src/types/api.ts:131`

```text
// GET /deployments/:deploymentId/timeline — bring-up/failure timeline (deployment
// row + persisted lifecycle events). `failure` mirrors the row's failure_* columns
// and is absent entirely when the row carries none.
// `state` shares the Deployment.state enum (= DeploymentState).
// GET /deployments/:deploymentId/failure — durable code/message that survives
// the deployment row's hard-delete. The container log tail is never included.
```
