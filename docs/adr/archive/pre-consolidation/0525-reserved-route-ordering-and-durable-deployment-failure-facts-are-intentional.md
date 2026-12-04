---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0525-reserved-route-ordering-and-durable-deployment-failure-facts-are-intentional.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5b856a302d972a045050af8f0a50cfcd475e512cc4913df3370abecc47a5e862
---

# Frontend ADR-0525: Reserved route ordering and durable deployment failure facts are intentional

## Context

Router takes first match; production DELETE hard-deletes the row.

## Decision

Static reserved routes precede parameterized routes. Failure facts live separately and survive deletion; timeline combines state/events. DELETE transitions failed, snapshots before clean-state overwrite, preserves original failedAt, then appends deleted event.

## Consequences

Reserved paths are not shadowed and deletion leaves accurate ordered history.

See [archived source comments](archive/source-comments/0525-reserved-route-ordering-and-durable-deployment-failure-facts-are-intentional.md).
