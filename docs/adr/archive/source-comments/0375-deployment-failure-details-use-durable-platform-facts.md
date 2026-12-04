---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0375-deployment-failure-details-use-durable-platform-facts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e7d112f86609ef9167919446740d98421336ac6d461958f05b02c6bc195afd2f
---

# Frontend ADR-0375: Deployment failure details use durable platform facts

## Context

DeploymentFailureDetail renders backend failure facts for diagnosis.

## Decision

Show durable backend facts and the documented failure interpretation instead of speculative machine diagnostics.

## Consequences

The detail view remains useful after incidents and does not expose reserved machine details.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployment-detail/DeploymentFailureDetail.tsx:9`

```text
/** The read face for a deployment whose row is already gone: code/message and
 *  timestamps come from the durable fact, never from a live container. */
```
