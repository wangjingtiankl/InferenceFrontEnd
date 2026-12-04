---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0506-dataset-project-attribution-uses-the-shared-active-project-gate.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: db2c4387d97c54e1767301c875d76b75c8876db0022b24d6708ca8ae9e613fba
---

# Frontend ADR-0506: Dataset project attribution uses the shared active-project gate

## Context

Dataset creation may attribute work to a project.

## Decision

Foreign/missing projects are 404 and archived projects 409 through requireActiveProject.

## Consequences

Attribution matches other workload handlers.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/datasets.ts:34`

```text
// gh #199 — optional client-project attribution (404 foreign / 409 archived).
```
