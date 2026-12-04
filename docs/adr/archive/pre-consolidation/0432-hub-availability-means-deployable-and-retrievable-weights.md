---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0432-hub-availability-means-deployable-and-retrievable-weights.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f0d604d6671849407f1904b7218e17f3e1aafdbfe3dd12dff05b7040d3ba8728
---

# Frontend ADR-0432: Hub availability means deployable and retrievable weights

## Context

VersionsCard maps hub weight states and retrieval eligibility.

## Decision

Treat hub weights as deployable and retrievable when available; there is no pin intermediate state. Retrieval filtering must retain adapter bytes.

## Consequences

Available models can be acted on immediately and adapter artifacts are not accidentally hidden.

See [archived source comments](archive/source-comments/0432-hub-availability-means-deployable-and-retrievable-weights.md).
