---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0375-deployment-failure-details-use-durable-platform-facts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e06efb1b7c9c9be4dbcbdff9f36b8f489dd0c97e8f57d35adea431477ec9806d
---

# Frontend ADR-0375: Deployment failure details use durable platform facts

## Context

DeploymentFailureDetail renders backend failure facts for diagnosis.

## Decision

Show durable backend facts and the documented failure interpretation instead of speculative machine diagnostics.

## Consequences

The detail view remains useful after incidents and does not expose reserved machine details.

See [archived source comments](archive/source-comments/0375-deployment-failure-details-use-durable-platform-facts.md).
