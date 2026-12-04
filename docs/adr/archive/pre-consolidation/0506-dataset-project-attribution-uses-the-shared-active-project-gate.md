---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0506-dataset-project-attribution-uses-the-shared-active-project-gate.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 117786e4091fdeb7c70e0fd4f434343eca7716fc0de34166f3f50cf35a028ce4
---

# Frontend ADR-0506: Dataset project attribution uses the shared active-project gate

## Context

Dataset creation may attribute work to a project.

## Decision

Foreign/missing projects are 404 and archived projects 409 through requireActiveProject.

## Consequences

Attribution matches other workload handlers.

See [archived source comments](archive/source-comments/0506-dataset-project-attribution-uses-the-shared-active-project-gate.md).
